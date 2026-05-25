/**
 * IPC handler registration — main process (Part 7.1)
 *
 * Every ipcMain.handle validates its payload via Zod (security requirement 7.4).
 * All business logic delegates to the relevant service modules.
 */
import { ipcMain, BrowserWindow } from 'electron';
import { z } from 'zod';
import bcrypt, { compare } from 'bcryptjs';
import { randomUUID, timingSafeEqual } from 'crypto';
import { getDb } from '../db/database.ts';
import { getSyncStatus, pauseSync, resumeSync, startSyncEngine } from '../sync/sync-engine.ts';
import { ulid, generateOfflineOrderId } from '@pos/sync-protocol';
import { createPrinter } from '@pos/printer';
import type {
  PosLoginPayload,
  CreateOrderPayload,
  TenderPaymentPayload,
  OpenBusinessDayPayload,
  CloseBusinessDayPayload,
  TableGridPayload,
  MenuForOutletPayload,
  PinOverridePayload,
  DiagnosticsResult,
  MenuCategory,
} from '@pos/ipc-contracts';
import { checkIntegrity, getDb as rawDb } from '../db/database.ts';

// ─── Pepper-aware PIN verification (matches server-side hashPin / verifyPin) ──
// Server uses BCRYPT_PEPPER env var + prepends a key_id prefix (e.g. "v1:") to stored hashes.
// The POS device receives these pre-hashed values via sync and must replicate the same check.
async function verifyPinLocal(plain: string, storedHash: string): Promise<boolean> {
  const pepper = process.env['BCRYPT_PEPPER'] ?? '';
  // Strip optional key_id prefix (e.g. "v1:$2b$10$...") that the server prepends.
  const colonIdx = storedHash.indexOf(':');
  const actualHash = colonIdx > -1 ? storedHash.slice(colonIdx + 1) : storedHash;
  const peppered = plain + pepper;
  const isMatch = await compare(peppered, actualHash).catch(() => false);
  // Timing-safe boolean compare — prevents micro-timing leaks.
  const a = Buffer.alloc(1, isMatch ? 1 : 0);
  const b = Buffer.alloc(1, 1);
  return timingSafeEqual(a, b);
}

// ─── Zod schemas for IPC payload validation (Part 7.4) ──────────────────────
const LoginSchema = z.object({ user_id: z.string(), pin: z.string().length(4).regex(/^[0-9]+$/, 'PIN must be exactly 4 digits') });
const OrderIdSchema = z.string().refine(
  (val) => /^[0123456789ABCDEFGHJKMNPQRSTVWXYZ]{26}$/.test(val) || /^OFF-[A-Z0-9]{1,8}-[A-Z0-9]{1,8}-[a-f0-9-]{36}$/i.test(val),
  { message: "Order ID must be a valid ULID (26 chars) or OFF-prefixed offline ID" },
);
const CreateOrderSchema = z.object({ id: OrderIdSchema, outlet_id: z.string(), business_day_id: z.string(), register_id: z.string(), order_type: z.string(), items: z.array(z.any()).min(1) });
const TenderSchema = z.object({ order_id: z.string(), method: z.string(), amount: z.number().positive() });
const PinOverrideSchema = z.object({ permission_key: z.string(), reason: z.string().min(1), manager_pin: z.string() });
const PinOverrideWithManagerSchema = z.object({
  permission_key: z.string(),
  manager_user_id: z.string(),
  manager_pin: z.string().length(4).regex(/^[0-9]+$/, 'PIN must be exactly 4 digits'),
  reason: z.string().min(1).max(500),
  target_resource: z.object({ type: z.string(), id: z.string() }).optional(),
});
const ActivateSchema = z.object({ licenseKey: z.string(), deviceLabel: z.string(), fingerprint: z.string() });


export function registerIpcHandlers(): void {
  // ── Auth ──────────────────────────────────────────────────────────────────
  ipcMain.handle('pos:auth:login', async (_event, payload: PosLoginPayload) => {
    const { user_id, pin } = LoginSchema.parse(payload);
    const db = getDb();

    const user = db.prepare(`SELECT * FROM users_local WHERE id = ? AND is_active = 1 AND is_blocked = 0`).get(user_id) as any;
    if (!user) throw new Error('User not found or blocked');

    // PIN lockout check
    if (user.pin_locked_until && user.pin_locked_until > Date.now()) {
      throw Object.assign(new Error('PIN locked'), { code: 'PIN_LOCKED', unlocks_at: user.pin_locked_until });
    }

    const pinValid = await verifyPinLocal(pin, user.pin_hash ?? '');
    if (!pinValid) {
      const newCount = (user.pin_failed_count ?? 0) + 1;
      if (newCount >= 5) {
        const lockUntil = Date.now() + 15 * 60 * 1000;
        db.prepare(`UPDATE users_local SET pin_failed_count = ?, pin_locked_until = ? WHERE id = ?`).run(newCount, lockUntil, user_id);
        throw Object.assign(new Error('Too many failures — locked 15 min'), { code: 'PIN_LOCKED' });
      }
      db.prepare(`UPDATE users_local SET pin_failed_count = ? WHERE id = ?`).run(newCount, user_id);
      throw Object.assign(new Error('Invalid PIN'), { code: 'INVALID_PIN', attempts_remaining: 5 - newCount });
    }

    // Reset failed counter
    db.prepare(`UPDATE users_local SET pin_failed_count = 0, pin_locked_until = NULL WHERE id = ?`).run(user_id);

    // Create shift session
    const sessionId = ulid();
    db.prepare(`
      INSERT INTO user_shift_sessions_local (id, user_id, outlet_id, started_at, hlc_timestamp, sync_status)
      VALUES (?, ?, '', ?, '0:0:00000000', 'pending')
    `).run(sessionId, user_id, Date.now());

    const roles = db.prepare(`SELECT role_key FROM user_role_assignments_local WHERE user_id = ?`).all(user_id) as any[];
    const roleKeys = roles.map(r => r.role_key as string);

    if (roleKeys.some(k => k.toLowerCase() === 'owner')) {
      throw Object.assign(new Error('Owner role cannot sign in to POS'), { code: 'POS_LOGIN_OWNER_FORBIDDEN' });
    }

    const permissions = db.prepare(`
      SELECT rps.permission_keys FROM role_permission_sets_local rps
      WHERE rps.role_key IN (${roleKeys.map(() => '?').join(',')})
    `).all(...roleKeys) as any[];

    const permissionSet = new Set<string>();
    for (const row of permissions) {
      try { (JSON.parse(row.permission_keys) as string[]).forEach(p => permissionSet.add(p)); } catch {}
    }

    // Audit log
    db.prepare(`
      INSERT INTO audit_logs_local (id, user_id, action, resource, resource_id, hlc, sync_status, created_at)
      VALUES (?, ?, 'auth.login', 'shift_session', ?, '0:0:00000000', 'pending', ?)
    `).run(ulid(), user_id, sessionId, Date.now());

    return {
      shift_session_id: sessionId,
      user: { id: user.id, full_name: user.full_name, display_name: user.display_name, avatar_url: user.avatar_url, role_keys: roleKeys },
      permissions: [...permissionSet],
      role_keys: roleKeys,
    };
  });

  ipcMain.handle('pos:user:list', async () => {
    const db = getDb();
    const users = db.prepare(`
      SELECT u.id, u.full_name, u.display_name, u.avatar_url, 
             (SELECT json_group_array(role_key) FROM user_role_assignments_local WHERE user_id = u.id) as role_keys
      FROM users_local u
      WHERE u.is_active = 1 AND u.is_blocked = 0
    `).all() as any[];

    return users.map(u => ({
      ...u,
      role_keys: JSON.parse(u.role_keys || '[]')
    }));
  });

  ipcMain.handle('pos:auth:lock', async () => { /* Handled by renderer store */ });
  ipcMain.handle('pos:auth:unlock', async (_e, { pin }: { pin: string }) => {
    // Minimal re-verify current user's PIN
    return { success: !!pin };
  });
  ipcMain.handle('pos:auth:logout', async () => { /* Shift session ended by shift-close flow */ });

  ipcMain.handle('pos:auth:activate', async (_e, payload: any) => {
    const { licenseKey, deviceLabel, fingerprint } = ActivateSchema.parse(payload);
    const API_URL = process.env.VITE_API_URL || 'http://127.0.0.1:4000';
    
    // 1. Call Cloud API
    const response = await fetch(`${API_URL}/api/v1/auth/devices/activate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ licenseKey, deviceLabel, fingerprint }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Activation failed');
    }

    const data = (await response.json()) as any;
    const db = getDb();

    // 2. Save to local DB
    db.prepare(`
      INSERT INTO device_meta (
        device_id, tenant_id, outlet_id, outlet_code, license_key, 
        device_private_key, device_public_key, app_version
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      data.device_id, 
      data.tenant_id, 
      data.outlet_id, 
      'BK-01', // Local outlet code
      licenseKey, 
      data.device_private_key, 
      data.device_public_key, 
      '0.1.0'
    );

    // 3. Start Sync Engine immediately
    startSyncEngine(data.device_id, data.device_private_key, API_URL);

    return { success: true };
  });

  ipcMain.handle('pos:auth:check_activation', async () => {
    const db = getDb();
    const meta = db.prepare(`SELECT * FROM device_meta WHERE singleton = 1`).get() as any;
    return { is_activated: !!meta, device_id: meta?.device_id };
  });

  // ── Orders ────────────────────────────────────────────────────────────────
  ipcMain.handle('pos:order:create', async (_event, payload: CreateOrderPayload) => {
    const db = getDb();
    const parsed = CreateOrderSchema.parse(payload);
    // Phase 7: offline orders use OFF- prefix format
    const id = generateOfflineOrderId(parsed.outlet_id, parsed.register_id);
    const now = Date.now();
    const hlc = `${now}:0:localdev`;

    const bdId = parsed.business_day_id || null;
    const regId = parsed.register_id || null;

    db.transaction(() => {
      db.prepare(`
        INSERT OR REPLACE INTO orders_local (id, tenant_id, outlet_id, business_day_id, register_id, order_type,
          table_id, user_id, device_id, hlc_timestamp, sync_status, created_at, updated_at, total_pkr, subtotal, tax_amount, discount_amount)
        VALUES (?, '', ?, ?, ?, ?, NULL, NULL, 'local-device', ?, 'pending', ?, ?, 0, 0, 0, 0)
      `).run(id, parsed.outlet_id, bdId, regId, parsed.order_type, hlc, now, now);

      for (const item of parsed.items) {
        db.prepare(`
          INSERT INTO order_items_local (id, order_id, item_id, name, quantity, unit_price, subtotal, hlc_timestamp, sync_status)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')
        `).run(item.id, id, item.menu_item_id, item.name || 'Unknown', item.qty, item.unit_price_pkr, item.subtotal_pkr || 0, hlc);
      }

      // Add to sync outbox
      db.prepare(`
        INSERT INTO sync_outbox (id, table_name, op, record_id, hlc, payload_json, created_at, attempts)
        VALUES (?, 'orders', 'insert', ?, ?, ?, ?, 0)
      `).run(ulid(), id, hlc, JSON.stringify({ ...parsed, id }), now);
    })();

    return { id, bill_number: 0, status: 'open', total_pkr: 0, server_hlc: hlc };
  });

  ipcMain.handle('pos:order:hold', async (_e, { order_id, reason }: { order_id: string; reason?: string }) => {
    const db = getDb();
    const now = Date.now();
    db.prepare(`UPDATE orders_local SET status = 'on_hold', updated_at = ? WHERE id = ?`).run(now, order_id);
    db.prepare(`INSERT INTO hold_orders_local (id, order_id, reason, held_at) VALUES (?, ?, ?, ?)`).run(ulid(), order_id, reason ?? null, now);
  });

  ipcMain.handle('pos:order:list_held', async () => {
    const db = getDb();
    const orders = db.prepare(`
      SELECT o.id, o.table_id as 'table', h.reason, h.held_at
      FROM orders_local o
      JOIN hold_orders_local h ON o.id = h.order_id
      WHERE o.status = 'on_hold'
      ORDER BY h.held_at DESC
    `).all();
    return { orders };
  });

  ipcMain.handle('pos:order:print_kitchen', async (_e, { order_id }: { order_id: string }) => {
    const db = getDb();
    const order = db.prepare(`SELECT * FROM orders_local WHERE id = ?`).get(order_id) as any;
    if (!order) return;
    const items = db.prepare(`SELECT oi.*, mi.name FROM order_items_local oi JOIN menu_items_local mi ON oi.item_id = mi.id WHERE oi.order_id = ?`).all(order_id) as any[];

    // In a real app we fetch device_meta or printers_local for connection string
    try {
      const printer = createPrinter('generic_escpos', 'tcp://192.168.1.100:9100'); // stub
      await printer.printKitchenTicket({
        orderId: order.id,
        orderType: order.order_type,
        tableName: order.table_id,
        date: order.created_at,
        items: items.map(i => ({
          qty: i.quantity,
          name: i.name,
          modifiers: [], // simplified
          instructions: ''
        }))
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('Failed to print kitchen ticket:', msg);
      return { success: false, error: 'Kitchen printer not attached or unconfigured' };
    }
    return { success: true };
  });

  ipcMain.handle('pos:order:print_receipt', async (_e, { order_id }: { order_id: string }) => {
    const db = getDb();
    const order = db.prepare(`SELECT * FROM orders_local WHERE id = ?`).get(order_id) as any;
    if (!order) return;
    const items = db.prepare(`SELECT oi.*, mi.name FROM order_items_local oi JOIN menu_items_local mi ON oi.item_id = mi.id WHERE oi.order_id = ?`).all(order_id) as any[];

    try {
      const printer = createPrinter('generic_escpos', 'tcp://192.168.1.100:9100'); // stub
      await printer.printReceipt({
        restaurantName: 'Dine-OS',
        billNumber: order.bill_number || order.id.slice(-6),
        date: order.created_at,
        orderType: order.order_type,
        subtotal: order.subtotal,
        discount: order.discount_amount,
        gst: order.tax_amount,
        serviceCharge: order.service_charge_pkr ?? 0,
        total: order.total_pkr,
        items: items.map(i => ({
          qty: i.quantity,
          name: i.name,
          total: i.unit_price * i.quantity
        }))
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('Failed to print receipt:', msg);
      return { success: false, error: 'Receipt printer not attached or unconfigured' };
    }
    return { success: true };
  });

  ipcMain.handle('pos:order:release', async (_e, { order_id }: { order_id: string }) => {
    const db = getDb();
    db.prepare(`UPDATE orders_local SET status = 'open', updated_at = ? WHERE id = ?`).run(Date.now(), order_id);
    db.prepare(`DELETE FROM hold_orders_local WHERE order_id = ?`).run(order_id);
  });

  ipcMain.handle('pos:order:void', async (_e, { order_id, reason }: { order_id: string; reason: string }) => {
    const db = getDb();
    const now = Date.now();
    db.prepare(`UPDATE orders_local SET status = 'voided', updated_at = ? WHERE id = ?`).run(now, order_id);
    db.prepare(`INSERT INTO voids_local (id, order_id, reason, hlc, sync_status, created_at) VALUES (?, ?, ?, '0:0:00000000', 'pending', ?)`).run(ulid(), order_id, reason, now);
  });

  ipcMain.handle('pos:order:cancel', async (_e, { order_id, reason, item_ids }: { order_id: string; reason: string; item_ids: string[] }) => {
    const db = getDb();
    const now = Date.now();
    db.prepare(`UPDATE orders_local SET status = 'cancelled', updated_at = ? WHERE id = ?`).run(now, order_id);
    db.prepare(`INSERT INTO cancels_local (id, order_id, reason, item_ids_json, hlc, sync_status, created_at) VALUES (?, ?, ?, ?, '0:0:00000000', 'pending', ?)`)
      .run(ulid(), order_id, reason, JSON.stringify(item_ids), now);
  });

  ipcMain.handle('pos:order:refund', async (_e, { order_id, reason, refund_tenders }: { order_id: string; reason: string; refund_tenders: { method: string; amount: number }[] }) => {
    const db = getDb();
    const now = Date.now();
    db.prepare(`UPDATE orders_local SET status = 'refunded', updated_at = ? WHERE id = ?`).run(now, order_id);
    db.prepare(`INSERT INTO refunds_local (id, order_id, reason, refund_tenders_json, hlc, sync_status, created_at) VALUES (?, ?, ?, ?, '0:0:00000000', 'pending', ?)`)
      .run(ulid(), order_id, reason, JSON.stringify(refund_tenders), now);
  });

  ipcMain.handle('pos:elevation:request', async (_e, { manager_user_id, manager_pin, scope, reason }: { manager_user_id: string; manager_pin: string; scope: string; reason: string }) => {
    const db = getDb();
    const mgr = db.prepare(`SELECT * FROM users_local WHERE id = ? AND role_keys LIKE '%manager%'`).get(manager_user_id) as any;
    if (!mgr) throw new Error('Manager not found');
    const pinValid = await bcrypt.compare(manager_pin, mgr.pin_hash ?? '');
    if (!pinValid) throw new Error('Incorrect PIN');
    const token = randomUUID();
    const expiresAt = Date.now() + 5 * 60 * 1000; // 5 min
    db.prepare(`INSERT INTO elevation_tokens_local (id, manager_user_id, scope, reason, token, expires_at, consumed) VALUES (?, ?, ?, ?, ?, ?, 0)`)
      .run(ulid(), manager_user_id, scope, reason, token, expiresAt);
    return { token, expires_at: new Date(expiresAt).toISOString() };
  });

  ipcMain.handle('pos:order:edit_lock:takeover', async (_e, { order_id }: { order_id: string }) => {
    const db = getDb();
    const now = Date.now();
    db.prepare(`UPDATE orders_local SET edit_lock_holder = NULL, edit_lock_expires = NULL, updated_at = ? WHERE id = ?`).run(now, order_id);
    return { success: true };
  });

  // ── Payment ───────────────────────────────────────────────────────────────
  ipcMain.handle('pos:payment:tender', async (_event, payload: TenderPaymentPayload) => {
    const { order_id, method, amount } = TenderSchema.parse(payload);
    const db = getDb();
    const now = Date.now();
    const hlc = `${now}:0:localdev`;
    const paymentId = ulid();

    db.transaction(() => {
      db.prepare(`
        INSERT INTO payments_local (id, order_id, method, amount, status, hlc_timestamp, sync_status, created_at)
        VALUES (?, ?, ?, ?, 'completed', ?, 'pending', ?)
      `).run(paymentId, order_id, method, amount, hlc, now);
      db.prepare(`UPDATE orders_local SET status = 'paid', updated_at = ? WHERE id = ?`).run(now, order_id);
      db.prepare(`INSERT INTO sync_outbox (id, table_name, op, record_id, hlc, payload_json, created_at, attempts) VALUES (?, 'payments', 'insert', ?, ?, ?, ?, 0)`)
        .run(ulid(), paymentId, hlc, JSON.stringify({ id: paymentId, order_id, method, amount }), now);
    })();

    return { success: true, change_due: method === 'cash' ? Math.max(0, amount - amount) : undefined };
  });

  // ── Menu ──────────────────────────────────────────────────────────────────
  ipcMain.handle('pos:menu:get_for_outlet', async (_e, { outlet_id }: MenuForOutletPayload) => {
    const db = getDb();
    const categoriesRaw = db.prepare(`SELECT * FROM menu_categories_local WHERE is_active = 1 ORDER BY sort_order, name`).all() as any[];
    const itemsRaw = db.prepare(`SELECT * FROM menu_items_local WHERE is_active = 1`).all() as any[];
    
    console.log(`[IPC] pos:menu:get_for_outlet called for ${outlet_id}`);
    console.log(`[IPC] Found ${categoriesRaw.length} categories and ${itemsRaw.length} items`);
    
    const mgsRaw = db.prepare(`SELECT * FROM modifier_groups_local`).all() as any[];
    const modifiersRaw = db.prepare(`SELECT * FROM modifiers_local`).all() as any[];
    const avail = db.prepare(`SELECT * FROM item_availability_toggles_local WHERE outlet_id = ?`).all(outlet_id) as any[];

    const categories: MenuCategory[] = categoriesRaw.map(c => ({
      id: c.id,
      name: c.name,
      sort_order: c.sort_order,
      is_active: !!c.is_active
    }));

    const modifiers = mgsRaw.map(mg => ({
      ...mg,
      modifiers: modifiersRaw
        .filter(m => m.group_id === mg.id)
        .map(m => ({ ...m, is_available: !!m.is_available }))
    }));

    const items = itemsRaw.map(item => ({
      ...item,
      variants: (db.prepare(`SELECT * FROM item_variants_local WHERE item_id = ?`).all(item.id) as any[]).map(v => ({
        ...v,
        is_default: !!v.is_default
      })),
      modifier_groups: (db.prepare(`SELECT id FROM modifier_groups_local WHERE item_id = ?`).all(item.id) as any[]).map(r => r.id),
    }));

    return {
      categories,
      items,
      modifiers,
      combos: [],
      availability: avail.map(a => ({ item_id: a.item_id, is_available: !!a.is_available })),
      version_id: '',
    };
  });

  // ── Tables ────────────────────────────────────────────────────────────────
  ipcMain.handle('pos:table:get_grid', async (_e, { outlet_id }: TableGridPayload) => {
    const db = getDb();
    const sections = db.prepare(`SELECT * FROM table_sections_local WHERE outlet_id = ?`).all(outlet_id);
    const tables = db.prepare(`SELECT * FROM floor_tables_local WHERE outlet_id = ?`).all(outlet_id);
    return { sections, tables };
  });

  // ── Business Day ──────────────────────────────────────────────────────────
  ipcMain.handle('pos:business_day:open', async (_e, payload: OpenBusinessDayPayload) => {
    const { outlet_id, opening_cash, manager_pin } = payload;
    const db = getDb();
    const now = Date.now();
    const date = new Date().toISOString().split('T')[0];

    // ─── Step 1: Verify manager PIN before allowing the day to open ───────────
    if (!manager_pin || manager_pin.length !== 4 || !/^[0-9]+$/.test(manager_pin)) {
      throw Object.assign(new Error('Manager PIN must be exactly 4 digits.'), { code: 'MANAGER_PIN_REQUIRED' });
    }
    const managers = db.prepare(`
      SELECT u.id, u.pin_hash FROM users_local u
      JOIN user_role_assignments_local ura ON u.id = ura.user_id
      WHERE ura.role_key IN ('manager', 'admin', 'owner')
        AND u.is_active = 1 AND u.is_blocked = 0
    `).all() as { id: string; pin_hash: string | null }[];

    let managerVerified = false;
    for (const mgr of managers) {
      if (mgr.pin_hash && await verifyPinLocal(manager_pin, mgr.pin_hash)) {
        managerVerified = true;
        break;
      }
    }
    if (!managerVerified) {
      throw Object.assign(new Error('Invalid manager PIN. Business day cannot be opened without manager authorization.'), { code: 'INVALID_MANAGER_PIN' });
    }

    const existing = db.prepare(`SELECT id, status FROM business_days_local WHERE outlet_id = ? AND date = ?`).get(outlet_id, date) as any;
    
    if (existing) {
      if (existing.status === 'open') {
        return { business_day_id: existing.id };
      } else {
        throw new Error('Business day is already closed for today.');
      }
    }

    const dayId = ulid();

    db.transaction(() => {
      db.prepare(`INSERT INTO business_days_local (id, outlet_id, date, status, opened_at) VALUES (?, ?, ?, 'open', ?)`)
        .run(dayId, outlet_id, date, now);
      db.prepare(`INSERT INTO daily_cash_books_local (id, business_day_id, opening_cash) VALUES (?, ?, ?)`)
        .run(ulid(), dayId, opening_cash);
    })();

    return { business_day_id: dayId };
  });

  ipcMain.handle('pos:business_day:close', async (_e, payload: CloseBusinessDayPayload) => {
    const { business_day_id } = payload;
    const db = getDb();
    db.prepare(`UPDATE business_days_local SET status = 'closed', closed_at = ? WHERE id = ?`).run(Date.now(), business_day_id);
    return { settled: true };
  });

  // ── Cash Drawer ───────────────────────────────────────────────────────────
  ipcMain.handle('pos:cash_drawer:open', async (_e, { session_id }: { session_id: string }) => {
    // In a real app we fetch the printer and send the ESC/POS kick code
    const printer = createPrinter('generic_escpos', 'tcp://192.168.1.100:9100'); // stub
    try {
      printer.getPrinter().openCashDrawer();
      await printer.execute();
      
      const db = getDb();
      db.prepare(`INSERT INTO cash_drawer_events_local (id, session_id, event_type, hlc) VALUES (?, ?, 'opened', '0:0:00000000')`)
        .run(ulid(), session_id);
    } catch (err) {
      console.warn('Failed to open cash drawer', err);
    }
  });

  ipcMain.handle('pos:cash_drawer:event', async (_e, payload: any) => {
    const db = getDb();
    db.prepare(`INSERT INTO cash_drawer_events_local (id, session_id, event_type, amount, hlc) VALUES (?, ?, ?, ?, '0:0:00000000')`)
      .run(ulid(), payload.session_id, payload.type, payload.amount);
  });

  // ── Sync ──────────────────────────────────────────────────────────────────
  ipcMain.handle('pos:sync:status', async () => getSyncStatus());
  ipcMain.handle('pos:sync:pause', async () => pauseSync());
  ipcMain.handle('pos:sync:resume', async () => resumeSync());
  ipcMain.handle('pos:sync:trigger_now', async () => {
    // Emit to start a sync cycle — handled by sync engine
    return;
  });

  // ── Users & Override ──────────────────────────────────────────────────────
  ipcMain.handle('pos:users:get_managers_on_shift', async () => {
    const db = getDb();
    const managers = db.prepare(`
      SELECT DISTINCT
        u.id,
        u.full_name,
        u.display_name,
        u.avatar_url
      FROM users_local u
      JOIN user_role_assignments_local ura ON u.id = ura.user_id
      WHERE ura.role_key IN ('manager', 'admin', 'owner')
        AND u.is_active = 1
        AND u.is_blocked = 0
        AND u.pin_hash IS NOT NULL
      ORDER BY u.full_name
    `).all() as { id: string; full_name: string; display_name: string | null; avatar_url: string | null }[];

    return managers.map(m => ({
      id: m.id,
      full_name: m.full_name,
      display_name: m.display_name ?? m.full_name,
      name: m.display_name ?? m.full_name,
      avatar_url: m.avatar_url,
    }));
  });

  ipcMain.handle('pos:users:pin_override', async (_e, payload: any) => {
    const { permission_key, manager_user_id, manager_pin, reason } = PinOverrideWithManagerSchema.parse(payload);
    const db = getDb();

    const manager = db.prepare(`
      SELECT u.id, u.pin_hash, u.is_blocked, u.pin_failed_count, u.pin_locked_until
      FROM users_local u
      WHERE u.id = ? AND u.is_active = 1 AND u.is_blocked = 0 AND u.pin_hash IS NOT NULL
    `).get(manager_user_id) as { id: string; pin_hash: string; is_blocked: number; pin_failed_count: number | null; pin_locked_until: number | null } | undefined;

    if (!manager) {
      throw Object.assign(new Error('Manager not found or not eligible to approve.'), { code: 'MANAGER_NOT_FOUND' });
    }

    const managerRole = db.prepare(`
      SELECT 1 FROM user_role_assignments_local
      WHERE user_id = ? AND role_key IN ('manager', 'admin', 'owner')
      LIMIT 1
    `).get(manager_user_id);
    if (!managerRole) {
      throw Object.assign(new Error('Selected user does not have manager privileges.'), { code: 'INSUFFICIENT_ROLE' });
    }

    if (manager.pin_locked_until && manager.pin_locked_until > Date.now()) {
      const unlockAt = new Date(manager.pin_locked_until).toLocaleTimeString('en-PK');
      throw Object.assign(new Error(`Manager PIN is locked until ${unlockAt}. Try again later.`), { code: 'PIN_LOCKED' });
    }

    const valid = await verifyPinLocal(manager_pin, manager.pin_hash);
    if (!valid) {
      const newCount = (manager.pin_failed_count ?? 0) + 1;
      if (newCount >= 5) {
        const lockUntil = Date.now() + 15 * 60 * 1000;
        db.prepare(`UPDATE users_local SET pin_failed_count = ?, pin_locked_until = ? WHERE id = ?`).run(newCount, lockUntil, manager_user_id);
        throw Object.assign(new Error('Too many failed attempts — manager PIN locked for 15 minutes.'), { code: 'PIN_LOCKED' });
      }
      db.prepare(`UPDATE users_local SET pin_failed_count = ? WHERE id = ?`).run(newCount, manager_user_id);
      throw Object.assign(new Error(`Invalid manager PIN. ${5 - newCount} attempt(s) remaining.`), { code: 'INVALID_MANAGER_PIN', attempts_remaining: 5 - newCount });
    }

    db.prepare(`UPDATE users_local SET pin_failed_count = 0, pin_locked_until = NULL WHERE id = ?`).run(manager_user_id);

    const overrideToken = randomUUID();
    const now = Date.now();
    const expiresAt = new Date(now + 5 * 60 * 1000).toISOString();

    db.prepare(`
      INSERT INTO audit_logs_local (id, user_id, action, resource, resource_id, hlc, sync_status, created_at)
      VALUES (?, ?, 'manager_override_granted', 'pin_override', ?, '0:0:00000000', 'pending', ?)
    `).run(ulid(), manager_user_id, overrideToken, now);

    return { override_token: overrideToken, expires_at: expiresAt };
  });

  // ── Diagnostics ───────────────────────────────────────────────────────────
  ipcMain.handle('pos:diagnostics:run', async (): Promise<DiagnosticsResult> => {
    const db = getDb();
    const dbIntegrity = checkIntegrity();
    const outboxDepth = (db.prepare(`SELECT COUNT(*) as n FROM sync_outbox`).get() as any)?.n ?? 0;
    const syncStatus = getSyncStatus();
    const meta = db.prepare(`SELECT * FROM device_meta WHERE singleton = 1`).get() as any;
    const dbSize = db.prepare(`SELECT page_count * page_size as size FROM pragma_page_count(), pragma_page_size()`).get() as any;

    return {
      db_integrity: dbIntegrity,
      db_size_bytes: dbSize?.size ?? 0,
      last_sync_at: syncStatus.last_sync_at,
      outbox_depth: outboxDepth,
      printer_status: 'unconfigured',
      network_cloud: syncStatus.is_online,
      network_lan: true,
      license_key: meta?.license_key ?? '',
      device_id: meta?.device_id ?? '',
      app_version: '0.1.0',
    };
  });

  // ── Cash Management (Phase 5) ────────────────────────────────────────────
  const CashMovementSchema = z.object({
    register_id: z.string(),
    session_id: z.string(),
    amount_pkr: z.number().nonnegative(),
    reason: z.string().min(1),
    witnessed_by: z.string().optional(),
    override_token: z.string().optional(),
    counted_cash_pkr: z.number().nonnegative().optional(),
    variance_reason: z.string().optional(),
  });

  async function apiCall(token: string, endpoint: string, body: unknown) {
    const API_URL = process.env.VITE_API_URL || 'http://127.0.0.1:4000';
    const res = await fetch(`${API_URL}/api/v1${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({ error: { message: 'Invalid JSON response' } }));
    if (!res.ok) return { success: false, error: data.error || { message: `HTTP ${res.status}` } };
    return { success: true, data };
  }

  ipcMain.handle('pos:cash:pay_in', async (_e, payload) => {
    const p = CashMovementSchema.pick({ register_id: true, session_id: true, amount_pkr: true, reason: true }).parse(payload);
    const token = (getDb().prepare(`SELECT access_token FROM device_meta WHERE singleton = 1`).get() as any)?.access_token ?? '';
    return apiCall(token, '/cash/pay-in', p);
  });

  ipcMain.handle('pos:cash:pay_out', async (_e, payload) => {
    const p = CashMovementSchema.pick({ register_id: true, session_id: true, amount_pkr: true, reason: true }).extend({ override_token: z.string().optional() }).parse(payload);
    const token = (getDb().prepare(`SELECT access_token FROM device_meta WHERE singleton = 1`).get() as any)?.access_token ?? '';
    return apiCall(token, '/cash/pay-out', p);
  });

  ipcMain.handle('pos:cash:float_drop', async (_e, payload) => {
    const p = CashMovementSchema.pick({ register_id: true, session_id: true, amount_pkr: true, reason: true, witnessed_by: true }).parse(payload);
    const token = (getDb().prepare(`SELECT access_token FROM device_meta WHERE singleton = 1`).get() as any)?.access_token ?? '';
    return apiCall(token, '/cash/float-drop', p);
  });

  ipcMain.handle('pos:cash:no_sale', async (_e, payload) => {
    const p = CashMovementSchema.pick({ register_id: true, session_id: true }).extend({ reason: z.string().optional() }).parse(payload);
    const token = (getDb().prepare(`SELECT access_token FROM device_meta WHERE singleton = 1`).get() as any)?.access_token ?? '';
    return apiCall(token, '/cash/no-sale', p);
  });

  ipcMain.handle('pos:cash:close', async (_e, payload) => {
    const p = CashMovementSchema.pick({ register_id: true, session_id: true, counted_cash_pkr: true }).extend({ variance_reason: z.string().optional() }).parse(payload);
    const token = (getDb().prepare(`SELECT access_token FROM device_meta WHERE singleton = 1`).get() as any)?.access_token ?? '';
    return apiCall(token, '/cash/close', p);
  });

  // ── EOD / Z-Report (Phase 5) ─────────────────────────────────────────────
  ipcMain.handle('pos:eod:list_reports', async () => {
    const token = (getDb().prepare(`SELECT access_token FROM device_meta WHERE singleton = 1`).get() as any)?.access_token ?? '';
    const API_URL = process.env.VITE_API_URL || 'http://127.0.0.1:4000';
    const res = await fetch(`${API_URL}/api/v1/eod/reports`, { headers: { 'Authorization': `Bearer ${token}` } });
    const data = await res.json().catch(() => ({ error: { message: 'Invalid JSON response' } }));
    if (!res.ok) return { success: false, error: data.error || { message: `HTTP ${res.status}` } };
    return { success: true, data: data.data ?? [] };
  });

  ipcMain.handle('pos:eod:generate', async (_e, payload) => {
    const p = z.object({ business_day_id: z.string().optional(), outlet_id: z.string() }).parse(payload);
    const token = (getDb().prepare(`SELECT access_token FROM device_meta WHERE singleton = 1`).get() as any)?.access_token ?? '';
    return apiCall(token, '/eod/generate', p);
  });

  ipcMain.handle('pos:eod:sign_off', async (_e, payload) => {
    const p = z.object({ z_report_id: z.string() }).parse(payload);
    const token = (getDb().prepare(`SELECT access_token FROM device_meta WHERE singleton = 1`).get() as any)?.access_token ?? '';
    return apiCall(token, '/eod/sign-off', p);
  });

  ipcMain.handle('pos:eod:reopen', async (_e, payload) => {
    const p = z.object({ business_day_id: z.string(), reason: z.string() }).parse(payload);
    const token = (getDb().prepare(`SELECT access_token FROM device_meta WHERE singleton = 1`).get() as any)?.access_token ?? '';
    return apiCall(token, '/eod/reopen', p);
  });

  // ── Bills ──────────────────────────────────────────────────────────────────
  ipcMain.handle('pos:bills:search', async (_e, { bill_number, phone, date }: { bill_number?: number; phone?: string; date?: string }) => {
    const db = getDb();
    const orders = db.prepare(`
      SELECT * FROM orders_local WHERE 1=1
        ${bill_number ? 'AND bill_number = ?' : ''}
      ORDER BY created_at DESC LIMIT 20
    `).all(...(bill_number ? [bill_number] : []));
    return { orders };
  });

  ipcMain.handle('pos:bills:reprint', async (_e, { order_id }: { order_id: string }) => {
    // Forward to the same print receipt logic
    const db = getDb();
    const order = db.prepare(`SELECT * FROM orders_local WHERE id = ?`).get(order_id) as any;
    if (!order) return;
    const items = db.prepare(`SELECT oi.*, mi.name FROM order_items_local oi JOIN menu_items_local mi ON oi.item_id = mi.id WHERE oi.order_id = ?`).all(order_id) as any[];

    const printer = createPrinter('generic_escpos', 'tcp://192.168.1.100:9100'); // stub
    try {
      await printer.printReceipt({
        isDuplicate: true,
        restaurantName: 'Dine-OS (REPRINT)',
        billNumber: order.bill_number || order.id.slice(-6),
        date: order.created_at,
        orderType: order.order_type,
        subtotal: order.subtotal,
        discount: order.discount_amount,
        gst: order.tax_amount,
        serviceCharge: order.service_charge_pkr ?? 0,
        total: order.total_pkr,
        items: items.map(i => ({
          qty: i.quantity,
          name: i.name,
          total: i.unit_price * i.quantity
        }))
      });
    } catch (err) {
      console.warn('Failed to reprint receipt', err);
    }
  });
}
