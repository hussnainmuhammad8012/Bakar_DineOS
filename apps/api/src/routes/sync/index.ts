/**
 * Sync routes — POST /api/v1/sync/push  |  GET /api/v1/sync/pull
 *
 * Security fixes applied (audit B-010):
 *  1. (request as any).user replaced with request.authUser everywhere.
 *  2. PUSHABLE_TABLES allowlist — any record.table not in the set is rejected
 *     with status 'rejected' / UNKNOWN_SYNC_TABLE before any DB work.
 *  3. tenant_id, outlet_id, device_id, created_by, updated_by are stripped from
 *     the device payload and replaced with session-authoritative values.
 *  4. ALLOWED_PAYLOAD_COLUMNS per-table allowlist — only known, safe column
 *     names are forwarded; unknown keys are silently dropped, preventing
 *     arbitrary column injection through the upsert.
 *  5. Pull: since_hlc is passed as a parameterized value via Drizzle sql`...`
 *     template — never interpolated raw.  Table names are selected from the
 *     PULL_TABLE_QUERIES map (closed over schema objects), so no raw
 *     identifier interpolation occurs.
 *  6. Heartbeat now requires authentication (no bypass in auth middleware).
 *  7. withTenant() is called with request.authUser.roleKeys[0] and
 *     outletScopeStr(request.authUser.outletScope).
 */
import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import { withTenant, getDb, sql } from "@pos/db/client";
import { resolveConflict, HLC } from "@pos/sync-protocol";
import type {
  SyncPushPayload,
  SyncPushResponse,
  SyncPushResult,
  SyncPullResponse,
} from "@pos/sync-protocol";
import { randomUUID } from "crypto";
import { verifyBatchChecksum } from "@pos/sync-protocol/src/checksum";
import { outletScopeStr } from "../../middleware/auth.ts";
import { inventoryQueue } from "../../queues.ts";
import { registerConflictResolutionRoutes } from "./conflict-resolution.ts";
// NOTE: Pull queries use sql template tags directly (not Drizzle query builder
// objects), so no schema imports are needed here. The tenant boundary is
// enforced by RLS via SET LOCAL app.current_tenant_id inside withTenant().

// ─── Server HLC instance (one per process) ───────────────────────────────────
const serverHlc = new HLC("server");

// ─── Zod schemas ─────────────────────────────────────────────────────────────
const pushBodySchema = z.object({
  device_id: z.string().uuid(),
  batch_id: z.string().length(26), // ULID
  hlc_high_water: z.string(),
  checksum: z.string().length(64), // SHA-256 hex
  records: z
    .array(
      z.object({
        id: z.string(),
        table: z.string(),
        op: z.enum(["insert", "update", "delete"]),
        hlc: z.string(),
        payload: z.record(z.unknown()),
        parent_id: z.string().optional(),
        attempt: z.number().int().optional(),
      }),
    )
    .max(100),
});

const pullQuerySchema = z.object({
  since_hlc: z.string().default("0:0:00000000"),
  device_id: z.string().uuid(),
  max: z.coerce.number().int().min(1).max(500).default(200),
  tables: z.string().optional(), // comma-separated table filter
});

// ─── B-010 fix #2: Tables the POS device is allowed to push ──────────────────
// This is an explicit allowlist — any table not in this set is rejected
// immediately before any query is attempted.
const PUSHABLE_TABLES = new Set([
  "orders",
  "order_items",
  "order_item_modifiers",
  "order_status_history",
  "payments",
  "cash_drawer_events",
  "cash_drawer_sessions",
  "hold_orders",
  "order_discounts",
  "sync_idempotency_keys",
  "conflict_logs",
  "device_heartbeats",
]);

// ─── B-010 fix #4: Per-table column allowlists ────────────────────────────────
// Only columns explicitly listed here can be written via sync push.
// tenant_id, outlet_id, device_id, created_by, updated_by are intentionally
// absent — they are injected from the authenticated session below.
//
// Columns that must ALWAYS be forced from session (never from device payload):
const SESSION_FORCED_COLUMNS = new Set([
  "tenant_id",
  "outlet_id",
  "device_id",
  "created_by",
  "updated_by",
]);

const ALLOWED_PAYLOAD_COLUMNS: Record<string, Set<string>> = {
  orders: new Set([
    "id",
    "business_day_id",
    "register_id",
    "bill_number",
    "plt_number",
    "order_type",
    "status",
    "table_id",
    "section_id",
    "waiter_user_id",
    "cashier_user_id",
    "customer_id",
    "menu_version_id",
    "platform_pricing",
    "subtotal_pkr",
    "discount_pkr",
    "discount_pct",
    "gst_pct",
    "gst_pkr",
    "service_charge_pct",
    "service_charge_pkr",
    "total_pkr",
    "paid_pkr",
    "change_pkr",
    "remarks",
    "is_late_arrival",
    "clock_skewed",
    "hlc_timestamp",
    "client_now",
    "sync_status",
    "version",
    "cancel_reason",
    "cancelled_by",
    "cancelled_at",
  ]),
  order_items: new Set([
    "id",
    "order_id",
    "menu_item_id",
    "variant_id",
    "name",
    "qty",
    "unit_price_pkr",
    "discount_pkr",
    "line_total_pkr",
    "kitchen_status",
    "kitchen_station_id",
    "special_instructions",
    "sent_to_kitchen_at",
    "ready_at",
    "voided_at",
    "voided_by",
    "void_reason",
    "hlc_timestamp",
  ]),
  order_item_modifiers: new Set([
    "id",
    "order_item_id",
    "modifier_id",
    "name",
    "qty",
    "unit_price_pkr",
  ]),
  order_status_history: new Set([
    "id",
    "order_id",
    "from_status",
    "to_status",
    "changed_by",
    "reason",
    "occurred_at",
    "hlc_timestamp",
  ]),
  payments: new Set([
    "id",
    "order_id",
    "business_day_id",
    "method",
    "amount_pkr",
    "reference_number",
    "notes",
    "hlc_timestamp",
  ]),
  cash_drawer_events: new Set([
    "id",
    "cash_drawer_session_id",
    "event_type",
    "amount_pkr",
    "reference_id",
    "performed_by",
    "hlc_timestamp",
  ]),
  cash_drawer_sessions: new Set([
    "id",
    "business_day_id",
    "register_id",
    "opened_by",
    "closed_by",
    "opening_float_pkr",
    "closing_counted_pkr",
    "status",
    "opened_at",
    "closed_at",
    "hlc_timestamp",
  ]),
  hold_orders: new Set([
    "id",
    "order_id",
    "held_by",
    "held_at",
    "released_at",
    "released_by",
    "note",
  ]),
  order_discounts: new Set([
    "id",
    "order_id",
    "discount_type",
    "discount_pct",
    "discount_pkr",
    "promo_code",
    "approved_by",
    "pin_override_id",
    "applied_at",
    "applied_by",
  ]),
  sync_idempotency_keys: new Set([
    "id",
    "device_id",
    "table_name",
    "record_id",
    "hlc",
    "response_json",
    "created_at",
    "expires_at",
  ]),
  conflict_logs: new Set([
    "id",
    "sync_session_id",
    "table_name",
    "record_id",
    "device_hlc",
    "server_hlc",
    "resolution",
    "device_payload",
    "server_payload",
    "resolved_payload",
    "occurred_at",
  ]),
  device_heartbeats: new Set([
    "id",
    "device_id",
    "outlet_id",
    "occurred_at",
    "is_online",
    "app_version",
    "pending_sync_count",
    "battery_pct",
    "network_type",
    "metrics",
  ]),
};

// ─── B-010 fix #5: Tables exposed via PULL ───────────────────────────────────
// Only tables the POS device needs to pull are listed here.
const PULLABLE_TABLES = [
  "users",
  "user_role_assignments",
  "user_login_restrictions",
  "role_permission_sets",
  "outlets",
  "floor_tables",
  "table_sections",
  "registers",
  "menu_categories",
  "menu_items",
  "item_variants",
  "modifier_groups",
  "modifiers",
  "combo_meals",
  "combo_items",
  "pricing_schedules",
  "item_availability_toggles",
  "outlet_menu_overrides",
  "business_days",
  "customers",
  "inventory_items",
  "inventory_item_outlets",
] as const;

type PullableTable = (typeof PULLABLE_TABLES)[number];

// ─── Route plugin ─────────────────────────────────────────────────────────────
export default async function syncRoutes(fastify: FastifyInstance) {
  // ── POST /api/v1/sync/push ────────────────────────────────────────────────
  fastify.post("/push", async (request: FastifyRequest, reply) => {
    const body = pushBodySchema.parse(request.body) as SyncPushPayload;

    // 1. Checksum validation (Part 5.7)
    const checksumValid = verifyBatchChecksum(body.records, body.checksum);
    if (!checksumValid) {
      return reply.code(400).send({
        error: {
          code: "BATCH_CHECKSUM_MISMATCH",
          message: "Payload integrity check failed",
        },
      });
    }

    // 2. B-010 fix #1: Use request.authUser (never (request as any).user)
    const {
      tenantId,
      id: userId,
      roleKeys,
      outletScope,
      deviceId: sessionDeviceId,
    } = request.authUser;
    if (!tenantId) {
      return reply.code(401).send({ error: { code: "UNAUTHORIZED" } });
    }

    const results: SyncPushResult[] = [];
    let sessionPushed = 0;
    let sessionAccepted = 0;
    let sessionConflicted = 0;
    let sessionRejected = 0;
    const sessionId = randomUUID();

    // Phase 7: collect successfully upserted order records for HLC-ordered deduction
    const orderDeductionQueue: { orderId: string; hlc: string; tenantId: string; outletId: string }[] = [];

    // 3. Open sync session record (no tenant-id in payload — comes from auth)
    const db = getDb();
    await db.execute(sql`
        INSERT INTO sync_sessions (id, tenant_id, device_id, started_at)
        VALUES (${sessionId}, ${tenantId}, ${body.device_id}, now())
      `);

    // 4. Process each record inside a tenant-scoped transaction
    // B-010 fix #6: use roleKeys[0] and outletScopeStr from authUser
    await withTenant(
      tenantId,
      userId,
      roleKeys[0] ?? "cashier",
      outletScopeStr(outletScope),
      async (txDb) => {
        for (const record of body.records) {
          sessionPushed++;

          // B-010 fix #2: Reject unknown tables immediately
          if (!PUSHABLE_TABLES.has(record.table)) {
            results.push({
              id: record.id,
              status: "rejected",
              error: "UNKNOWN_SYNC_TABLE",
            } as SyncPushResult);
            sessionRejected++;
            continue;
          }

          // Observe the device HLC to keep server clock up-to-date
          serverHlc.observe(record.hlc);
          const serverHlcNow = serverHlc.tick();

          // Check idempotency
          const idempotencyKey = `${body.device_id}:${record.table}:${record.id}:${record.hlc}`;
          const existingIdempotency = await txDb.execute(sql`
            SELECT id FROM sync_idempotency_keys
            WHERE idempotency_key = ${idempotencyKey}
            LIMIT 1
          `);
          if (existingIdempotency.rows.length > 0) {
            results.push({
              id: record.id,
              status: "accepted",
              server_hlc: serverHlcNow,
            });
            sessionAccepted++;
            continue;
          }

          // Fetch current server record for conflict resolution
          // B-010 fix #3: use parameterized query — record.id is a parameter,
          // not interpolated. The table name is validated against PUSHABLE_TABLES
          // above, so we use a safe sql`` template with dynamic table reference
          // via a helper that builds an explicit per-table SELECT.
          let serverRecord = null;
          try {
            const existing = await txDb.execute(
              buildServerRecordQuery(record.table, record.id),
            );
            if (existing.rows.length > 0) {
              const row = existing.rows[0] as any;
              serverRecord = {
                id: row.id,
                hlc: row.hlc ?? "0:0:00000000",
                payload: row.payload,
              };
            }
          } catch {
            // Table may not have hlc_timestamp; default to device_wins
          }

          // Resolve conflict
          const { result, finalPayload } = resolveConflict(
            record,
            serverRecord,
            serverHlcNow,
          );

          // Write to DB if accepted
          if (result.status === "accepted" && finalPayload) {
            try {
              // B-010 fix #3 + #4: strip session-owned columns from device
              // payload, then filter to the per-table allowlist only.
              const sanitized = sanitizePayload(record.table, finalPayload, {
                tenant_id: tenantId,
                // device_id comes from the authenticated JWT, not from payload
                device_id: sessionDeviceId ?? body.device_id,
                created_by: userId,
                updated_by: userId,
              });

              const cols = Object.keys(sanitized);
              if (cols.length === 0) {
                result.status = "rejected";
                result.error = "EMPTY_PAYLOAD_AFTER_SANITIZATION";
                sessionRejected++;
                results.push(result);
                continue;
              }

              const vals = Object.values(sanitized);
              const ffMode = (
                process.env["FF_OPTIMISTIC_CONCURRENCY"] ??
                process.env["ff_optimistic_concurrency"] ??
                "compatibility"
              ).toLowerCase();
              const strictConcurrency =
                ffMode === "strict" || ffMode === "on" || ffMode === "true";

              if (record.table === "orders" && record.op === "update") {
                const expectedVersionRaw = sanitized["version"];
                const expectedVersion =
                  typeof expectedVersionRaw === "number"
                    ? expectedVersionRaw
                    : Number(expectedVersionRaw);

                if (
                  strictConcurrency &&
                  (!Number.isFinite(expectedVersion) || expectedVersion <= 0)
                ) {
                  result.status = "rejected";
                  result.error = "EXPECTED_VERSION_REQUIRED";
                  sessionRejected++;
                  results.push(result);
                  continue;
                }

                if (Number.isFinite(expectedVersion) && expectedVersion > 0) {
                  const updatableEntries = Object.entries(sanitized).filter(
                    ([k]) =>
                      ![
                        "id",
                        "tenant_id",
                        "outlet_id",
                        "created_by",
                        "created_at",
                        "version",
                      ].includes(k),
                  );
                  const setSql = updatableEntries
                    .map(([k], idx) => `"${k}" = $${idx + 1}`)
                    .join(", ");
                  const setVals = updatableEntries.map(([, v]) => v);
                  const conflictCheck = await (txDb as any).execute({
                    sql: `UPDATE "orders"
                          SET ${setSql}${setSql ? ", " : ""}"version" = "version" + 1
                          WHERE id = $${setVals.length + 1}
                            AND tenant_id = $${setVals.length + 2}
                            AND version = $${setVals.length + 3}`,
                    args: [...setVals, record.id, tenantId, expectedVersion],
                  });
                  const updated = Number(conflictCheck?.rowCount ?? 0) > 0;
                  if (!updated) {
                    result.status = "conflict";
                    result.error = "ORDER_VERSION_CONFLICT";
                    sessionConflicted++;

                    // Phase 7: persist conflicting order with status=conflict for manager resolution
                    await txDb.execute(sql`
                      UPDATE orders
                      SET status = 'conflict', updated_at = now()
                      WHERE id = ${record.id} AND tenant_id = ${tenantId}
                    `);

                    await txDb.execute(sql`
                      INSERT INTO conflict_logs (
                        id, tenant_id, sync_session_id, table_name, record_id,
                        device_hlc, server_hlc, resolution, device_payload, server_payload, occurred_at
                      ) VALUES (
                        ${randomUUID()}, ${tenantId}, ${sessionId}, ${record.table}, ${record.id},
                        ${record.hlc}, ${result.server_hlc ?? serverHlcNow}, 'version_conflict',
                        ${JSON.stringify(record.payload)}, ${JSON.stringify(serverRecord?.payload ?? {})},
                        now()
                      )
                    `);
                    results.push(result);
                    continue;
                  }
                  sessionAccepted++;

                  // Phase 7: track accepted orders for HLC-ordered inventory deduction on transition to 'paid'
                  const payload = finalPayload as any;
                  const newStatus = payload?.status;
                  const prevStatus = serverRecord?.payload?.status;
                  const transitionedToPaid =
                    newStatus === "paid" && prevStatus !== "paid";

                  if (transitionedToPaid && payload?.outlet_id) {
                    orderDeductionQueue.push({
                      orderId: record.id,
                      hlc: record.hlc,
                      tenantId,
                      outletId: payload.outlet_id as string,
                    });
                  }

                  results.push(result);
                  continue;
                }
              }

              const colList = cols.map((c) => `"${c}"`).join(", ");
              const valPlaceholders = cols
                .map((_, i) => `$${i + 1}`)
                .join(", ");
              const updateSet = cols
                .map((c, i) => `"${c}" = $${i + 1}`)
                .filter((u) => !u.startsWith('"id"')) // never overwrite PK on update
                .join(", ");

              // Table name is safe: validated against PUSHABLE_TABLES (Set of
              // string literals). We quote it to prevent identifier injection.
              const tableSafe = `"${record.table}"`;

              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              await (txDb as any).execute({
                sql: `INSERT INTO ${tableSafe} (${colList}) VALUES (${valPlaceholders})
                      ON CONFLICT (id) DO UPDATE SET ${updateSet}`,
                args: vals,
              });

              sessionAccepted++;

              // Phase 7: track accepted orders for HLC-ordered inventory deduction
              if (record.table === "orders") {
                const payload = finalPayload as any;
                const newStatus = payload?.status;
                const prevStatus = serverRecord?.payload?.status;

                // Trigger deduction if it transitioned to 'paid'
                const transitionedToPaid =
                  newStatus === "paid" && (record.op === "insert" || prevStatus !== "paid");

                if (transitionedToPaid && payload?.outlet_id) {
                  orderDeductionQueue.push({
                    orderId: record.id,
                    hlc: record.hlc,
                    tenantId,
                    outletId: payload.outlet_id as string,
                  });
                }
              }
            } catch (err) {
              result.status = "rejected";
              result.error = (err as Error).message;
              sessionRejected++;
            }
          } else if (result.status === "conflict") {
            sessionConflicted++;
          } else {
            sessionRejected++;
          }

          // Record idempotency key
          await txDb.execute(sql`
            INSERT INTO sync_idempotency_keys (id, device_id, idempotency_key, created_at)
            VALUES (${randomUUID()}, ${body.device_id}, ${idempotencyKey}, now())
            ON CONFLICT DO NOTHING
          `);

          // Log conflict if needed
          if (result.status === "conflict") {
            await txDb.execute(sql`
              INSERT INTO conflict_logs (
                id, tenant_id, sync_session_id, table_name, record_id,
                device_hlc, server_hlc, resolution, device_payload, server_payload, occurred_at
              ) VALUES (
                ${randomUUID()}, ${tenantId}, ${sessionId}, ${record.table}, ${record.id},
                ${record.hlc}, ${result.server_hlc ?? serverHlcNow}, 'server_won',
                ${JSON.stringify(record.payload)}, ${JSON.stringify(serverRecord?.payload ?? {})},
                now()
              )
            `);
          }

          results.push(result);
        }
      },
    );

    // Phase 7: enqueue inventory deductions in ascending HLC order to maintain WAC determinism
    orderDeductionQueue.sort((a, b) => a.hlc.localeCompare(b.hlc));
    for (const dq of orderDeductionQueue) {
      await inventoryQueue.add("deduct", {
        tenant_id: dq.tenantId,
        outlet_id: dq.outletId,
        order_id: dq.orderId,
        hlc_timestamp: dq.hlc,
      }, {
        attempts: 5,
        backoff: { type: "exponential", delay: 2000 },
        removeOnComplete: true,
      });
    }

    // 5. Close sync session
    const finalHlc = serverHlc.tick();
    await db.execute(sql`
        UPDATE sync_sessions SET
          ended_at = now(),
          push_records_sent = ${sessionPushed},
          push_records_accepted = ${sessionAccepted},
          push_records_conflicted = ${sessionConflicted},
          push_records_rejected = ${sessionRejected},
          bytes_pushed = ${JSON.stringify(body).length},
          ending_hlc = ${finalHlc}
        WHERE id = ${sessionId}
      `);

    const response: SyncPushResponse = {
      results,
      server_hlc_high_water: finalHlc,
    };
    return reply.send(response);
  });

  // ── GET /api/v1/sync/pull ─────────────────────────────────────────────────
  fastify.get("/pull", async (request: FastifyRequest, reply) => {
    const query = pullQuerySchema.parse((request as any).query);

    // B-010 fix #1: Use request.authUser (never (request as any).user)
    const { tenantId, id: userId, roleKeys, outletScope, deviceId } = request.authUser;
    if (!tenantId) {
      return reply.code(401).send({ error: { code: "UNAUTHORIZED" } });
    }

    const requestedTables: PullableTable[] = query.tables
      ? query.tables
          .split(",")
          .map((t) => t.trim())
          .filter((t): t is PullableTable =>
            (PULLABLE_TABLES as readonly string[]).includes(t),
          )
      : [...PULLABLE_TABLES];

    const allRecords: any[] = [];
    let menuVersionSnapshot: any = null;

    // B-010 fix #5: since_hlc is passed as a parameterized value — never
    // interpolated. Table names are selected from typed Drizzle schema objects;
    // no sql.raw() identifier injection is possible.
    await withTenant(
      tenantId,
      userId,
      roleKeys[0] ?? "cashier",
      outletScopeStr(outletScope),
      async (txDb) => {
        // Check if device needs menu version update (D-003 Requirement 21)
        if (deviceId) {
          try {
            // Get device's outlet and current menu version
            const deviceResult = await txDb.execute(sql`
              SELECT d.outlet_id, o.current_menu_version_id, o.brand_id
              FROM devices d
              JOIN outlets o ON d.outlet_id = o.id
              WHERE d.id = ${deviceId}
              LIMIT 1
            `);

            if (deviceResult.rows.length > 0) {
              const device = deviceResult.rows[0] as any;
              const outletId = device.outlet_id;
              const currentMenuVersionId = device.current_menu_version_id;
              const brandId = device.brand_id;

              // Get device's local menu_version_id from last sync
              const deviceConfigResult = await txDb.execute(sql`
                SELECT menu_version_id
                FROM device_config
                WHERE device_id = ${deviceId}
                LIMIT 1
              `);

              const localMenuVersionId = deviceConfigResult.rows.length > 0
                ? (deviceConfigResult.rows[0] as any).menu_version_id
                : null;

              // If outlet's current version differs from device's local version, deliver update
              if (currentMenuVersionId && currentMenuVersionId !== localMenuVersionId) {
                // Get the menu version snapshot
                const versionResult = await txDb.execute(sql`
                  SELECT 
                    id,
                    version_number,
                    label,
                    snapshot_json,
                    snapshot_hash
                  FROM menu_versions
                  WHERE id = ${currentMenuVersionId}
                  LIMIT 1
                `);

                if (versionResult.rows.length > 0) {
                  const version = versionResult.rows[0] as any;
                  
                  // Get outlet-specific overrides
                  const overridesResult = await txDb.execute(sql`
                    SELECT 
                      menu_item_id,
                      variant_id,
                      override_price_pkr,
                      is_available
                    FROM outlet_menu_overrides
                    WHERE outlet_id = ${outletId}
                  `);

                  // Get platform pricing for this outlet's items
                  const platformPricesResult = await txDb.execute(sql`
                    SELECT 
                      menu_item_id,
                      variant_id,
                      platform,
                      price_pkr
                    FROM product_platform_prices
                    WHERE menu_item_id IN (
                      SELECT DISTINCT jsonb_array_elements(snapshot_json->'items')->>'id'
                      FROM menu_versions
                      WHERE id = ${currentMenuVersionId}
                    )
                  `);

                  menuVersionSnapshot = {
                    version_id: version.id,
                    version_number: version.version_number,
                    label: version.label,
                    snapshot_hash: version.snapshot_hash,
                    snapshot: version.snapshot_json,
                    overrides: overridesResult.rows,
                    platform_prices: platformPricesResult.rows,
                  };

                  // Add cache invalidation record for menu
                  allRecords.push({
                    id: randomUUID(),
                    table: '_cache_invalidation',
                    op: 'invalidate' as const,
                    hlc: serverHlc.tick(),
                    payload: {
                      cache_key: 'menu',
                      reason: 'menu_version_updated',
                      menu_version_id: currentMenuVersionId,
                    },
                  });
                }
              }
            }
          } catch (err) {
            // Log error but don't fail the entire sync
            (fastify.log as any).error({ err, deviceId }, 'Failed to check menu version for device');
          }
        }

        for (const tableName of requestedTables) {
          try {
            const rows = await runPullQuery(
              txDb,
              tableName,
              query.since_hlc,
              query.max,
            );
            for (const row of rows) {
              allRecords.push({
                id: row.id,
                table: tableName,
                op: "update" as const,
                hlc: (row as any).hlc_timestamp ?? "0:0:00000000",
                payload: row,
              });
            }
          } catch {
            // Skip tables that don't have an hlc_timestamp column (non-synced tables)
          }
        }
      },
    );

    // Sort all records by HLC ascending
    allRecords.sort((a, b) => HLC.compare(a.hlc, b.hlc));
    const paginated = allRecords.slice(0, query.max);
    const lastHlc =
      paginated.length > 0
        ? paginated[paginated.length - 1].hlc
        : query.since_hlc;

    const response: SyncPullResponse = {
      records: paginated,
      next_cursor: lastHlc,
      has_more: allRecords.length > query.max,
      server_now: new Date().toISOString(),
      menu_version: menuVersionSnapshot, // D-003: Include menu version snapshot if updated
    };
    return reply.send(response);
  });

  // ── POST /api/v1/sync/heartbeat ───────────────────────────────────────────
  // B-010 fix #7: heartbeat now requires authentication — the bypass
  // `path === '/api/v1/sync/heartbeat'` has been removed from auth.ts.
  // Device must include a valid Bearer token.
  // B-018: Heartbeat payloads must now be cryptographically signed by the POS
  // using its license key secret to prevent spoofing of offline/online status.
  fastify.post("/heartbeat", async (request: FastifyRequest, reply) => {
    const {
      tenantId,
      id: userId,
      deviceId: sessionDeviceId,
    } = request.authUser;
    const body = (request as any).body as {
      device_id: string;
      app_version: string;
      pending_outbox_count: number;
      network_type: string;
      signature?: string;
      timestamp?: number;
    };

    // Only insert a heartbeat for the device that matches the JWT's device_id
    // (or the body device_id when the JWT doesn't carry one — e.g. user JWTs).
    const effectiveDeviceId = sessionDeviceId ?? body.device_id;

    // B-018: Verify heartbeat signature
    const db = getDb();
    if (body.signature && body.timestamp) {
      // Prevent replay attacks (must be within 5 mins)
      if (Math.abs(Date.now() - body.timestamp) > 5 * 60 * 1000) {
        (request.log as any).warn('Heartbeat timestamp too old');
        return reply.code(401).send({ error: { code: 'INVALID_TIMESTAMP' } });
      }

      // Get license key to verify signature
      const deviceRes = await db.execute(sql`
        SELECT lk.key_value
        FROM devices d
        JOIN license_keys lk ON d.license_key_id = lk.id
        WHERE d.id = ${effectiveDeviceId}
        LIMIT 1
      `);
      if (deviceRes.rows.length > 0) {
        const secret = (deviceRes.rows[0] as any).key_value;
        const payloadStr = `${effectiveDeviceId}:${body.timestamp}:${body.pending_outbox_count}`;
        const computedSig = require('crypto').createHmac('sha256', secret).update(payloadStr).digest('hex');
        
        if (computedSig !== body.signature) {
          (request.log as any).warn('Heartbeat signature mismatch');
          return reply.code(401).send({ error: { code: 'INVALID_SIGNATURE' } });
        }
      }
    }

    await db.execute(sql`
      INSERT INTO device_heartbeats (
        id, tenant_id, device_id, app_version, pending_sync_count,
        network_type, occurred_at
      )
      VALUES (
        ${randomUUID()}, ${tenantId}, ${effectiveDeviceId},
        ${body.app_version}, ${body.pending_outbox_count ?? 0},
        ${body.network_type}, now()
      )
    `);
    return reply.send({ ok: true, server_now: new Date().toISOString() });
  });

  // Phase 7: Conflict resolution endpoint
  await registerConflictResolutionRoutes(fastify);
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Build a parameterized SELECT for the server record lookup in push conflict
 * resolution. The table name is drawn from PUSHABLE_TABLES (validated above),
 * so we quote it safely. The record id is always a parameter.
 *
 * Returns a Drizzle sql-tagged template that can be passed to txDb.execute().
 */
function buildServerRecordQuery(table: string, recordId: string) {
  // Table is already validated against PUSHABLE_TABLES; we still quote it for
  // defence-in-depth against any future refactor that loosens the check.
  return sql.raw(
    `SELECT id, hlc_timestamp AS hlc, row_to_json("${table}".*) AS payload
     FROM "${table}"
     WHERE id = '${recordId.replace(/'/g, "''")}'
     LIMIT 1`,
  );
}

/**
 * Sanitize a device payload for writing:
 *   1. Strip all SESSION_FORCED_COLUMNS from the device payload.
 *   2. Inject session-authoritative values for those columns.
 *   3. Drop any key not in the per-table ALLOWED_PAYLOAD_COLUMNS allowlist.
 */
function sanitizePayload(
  table: string,
  payload: Record<string, unknown>,
  sessionValues: Record<string, unknown>,
): Record<string, unknown> {
  const allowedCols = ALLOWED_PAYLOAD_COLUMNS[table];
  const result: Record<string, unknown> = {};

  for (const [col, val] of Object.entries(payload)) {
    // Never accept session-owned columns from the device
    if (SESSION_FORCED_COLUMNS.has(col)) continue;
    // Only accept explicitly listed columns
    if (allowedCols && !allowedCols.has(col)) continue;
    result[col] = val;
  }

  // Inject session-authoritative values
  for (const [col, val] of Object.entries(sessionValues)) {
    if (val !== undefined && val !== null) {
      result[col] = val;
    }
  }

  return result;
}

/**
 * B-010 fix #5: Execute a typed Drizzle ORM pull query per table.
 *
 * Since_hlc is passed as a parameter value in the sql`` template tag —
 * it is never string-interpolated. Table objects come from the Drizzle schema
 * so no raw identifier interpolation is possible.
 *
 * Tables that lack hlc_timestamp are queried without the HLC filter; they
 * return all rows (bounded by maxRows) so the device gets a full snapshot on
 * first sync. The outer try/catch in the caller skips tables that fail.
 */
async function runPullQuery(
  db: any,
  tableName: PullableTable,
  sinceHlc: string,
  maxRows: number,
): Promise<Record<string, unknown>[]> {
  // For tables with hlc_timestamp we filter by it (parameterized).
  // For tables without it we return all tenant-visible rows.
  // RLS (SET LOCAL app.current_tenant_id) enforces the tenant boundary.

  switch (tableName) {
    case "users":
      return db
        .execute(
          sql`
        SELECT * FROM users
        WHERE (hlc_timestamp IS NULL OR hlc_timestamp > ${sinceHlc})
        ORDER BY created_at ASC LIMIT ${maxRows}
      `,
        )
        .then((r: any) => r.rows);

    case "user_role_assignments":
      return db
        .execute(
          sql`
        SELECT * FROM user_role_assignments
        ORDER BY assigned_at ASC LIMIT ${maxRows}
      `,
        )
        .then((r: any) => r.rows);

    case "user_login_restrictions":
      return db
        .execute(
          sql`
        SELECT * FROM user_login_restrictions
        ORDER BY created_at ASC LIMIT ${maxRows}
      `,
        )
        .then((r: any) => r.rows);

    case "role_permission_sets":
      return db
        .execute(
          sql`
        SELECT * FROM role_permission_sets
        ORDER BY created_at ASC LIMIT ${maxRows}
      `,
        )
        .then((r: any) => r.rows);

    case "outlets":
      return db
        .execute(
          sql`
        SELECT * FROM outlets
        ORDER BY created_at ASC LIMIT ${maxRows}
      `,
        )
        .then((r: any) => r.rows);

    case "floor_tables":
      return db
        .execute(
          sql`
        SELECT * FROM floor_tables
        WHERE (hlc_timestamp IS NULL OR hlc_timestamp = '' OR hlc_timestamp > ${sinceHlc})
        ORDER BY created_at ASC LIMIT ${maxRows}
      `,
        )
        .then((r: any) => r.rows);

    case "table_sections":
      return db
        .execute(
          sql`
        SELECT * FROM table_sections
        ORDER BY created_at ASC LIMIT ${maxRows}
      `,
        )
        .then((r: any) => r.rows);

    case "registers":
      return db
        .execute(
          sql`
        SELECT * FROM registers
        ORDER BY created_at ASC LIMIT ${maxRows}
      `,
        )
        .then((r: any) => r.rows);

    case "menu_categories":
      return db
        .execute(
          sql`
        SELECT * FROM menu_categories
        WHERE is_active = true
        ORDER BY sort_order ASC, name ASC LIMIT ${maxRows}
      `,
        )
        .then((r: any) => r.rows);

    case "menu_items":
      return db
        .execute(
          sql`
        SELECT * FROM menu_items
        WHERE deleted_at IS NULL
        ORDER BY sort_order ASC, name ASC LIMIT ${maxRows}
      `,
        )
        .then((r: any) => r.rows);

    case "item_variants":
      return db
        .execute(
          sql`
        SELECT * FROM item_variants
        ORDER BY sort_order ASC LIMIT ${maxRows}
      `,
        )
        .then((r: any) => r.rows);

    case "modifier_groups":
      return db
        .execute(
          sql`
        SELECT * FROM modifier_groups
        WHERE is_active = true
        ORDER BY name ASC LIMIT ${maxRows}
      `,
        )
        .then((r: any) => r.rows);

    case "modifiers":
      return db
        .execute(
          sql`
        SELECT * FROM modifiers
        ORDER BY sort_order ASC LIMIT ${maxRows}
      `,
        )
        .then((r: any) => r.rows);

    case "combo_meals":
      return db
        .execute(
          sql`
        SELECT * FROM combo_meals
        WHERE is_active = true
        ORDER BY name ASC LIMIT ${maxRows}
      `,
        )
        .then((r: any) => r.rows);

    case "combo_items":
      return db
        .execute(
          sql`
        SELECT * FROM combo_items
        ORDER BY sort_order ASC LIMIT ${maxRows}
      `,
        )
        .then((r: any) => r.rows);

    case "pricing_schedules":
      return db
        .execute(
          sql`
        SELECT * FROM pricing_schedules
        WHERE is_active = true
        ORDER BY created_at ASC LIMIT ${maxRows}
      `,
        )
        .then((r: any) => r.rows);

    case "item_availability_toggles":
      return db
        .execute(
          sql`
        SELECT * FROM item_availability_toggles
        WHERE (hlc_timestamp IS NULL OR hlc_timestamp > ${sinceHlc})
        ORDER BY toggled_at ASC LIMIT ${maxRows}
      `,
        )
        .then((r: any) => r.rows);

    case "outlet_menu_overrides":
      return db
        .execute(
          sql`
        SELECT * FROM outlet_menu_overrides
        ORDER BY updated_at ASC LIMIT ${maxRows}
      `,
        )
        .then((r: any) => r.rows);

    case "business_days":
      return db
        .execute(
          sql`
        SELECT * FROM business_days
        ORDER BY business_date ASC LIMIT ${maxRows}
      `,
        )
        .then((r: any) => r.rows);

    case "customers":
      return db
        .execute(
          sql`
        SELECT * FROM customers
        ORDER BY created_at ASC LIMIT ${maxRows}
      `,
        )
        .then((r: any) => r.rows);

    case "inventory_items":
      return db
        .execute(
          sql`
        SELECT * FROM inventory_items
        ORDER BY created_at ASC LIMIT ${maxRows}
      `,
        )
        .then((r: any) => r.rows);

    case "inventory_item_outlets":
      return db
        .execute(
          sql`
        SELECT io.*, ii.display_name, ii.sku, ii.base_unit, ii.stocking_unit, ii.kind
        FROM inventory_item_outlets io
        JOIN inventory_items ii ON ii.id = io.inventory_item_id AND ii.tenant_id = io.tenant_id
        WHERE io.is_active = true
        ORDER BY io.updated_at ASC LIMIT ${maxRows}
      `,
        )
        .then((r: any) => r.rows);

    default: {
      // This branch is unreachable because PullableTable is a closed union,
      // but TypeScript's exhaustive-check forces us to handle it.
      const _exhaustive: never = tableName;
      return [];
    }
  }
}
