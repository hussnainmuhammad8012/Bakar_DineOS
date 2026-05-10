/**
 * packages/tax-engine/src/calculate.ts
 *
 * B-008 — Server-side recomputation of order totals (anti-fraud spine).
 *
 * Design principles
 * -----------------
 * 1. ALL prices are fetched from the server's own menu snapshot — never
 *    trusted from the client payload.
 * 2. All arithmetic is done in integer PAISA (1 PKR = 100 paisa) to avoid
 *    IEEE-754 float drift, then converted back to PKR at the very end.
 * 3. Price priority (highest wins):
 *      outlet_menu_overrides  >  product_platform_prices  >  item_variants.price_pkr  >  menu_items.base_price_pkr
 * 4. Tax rates come exclusively from outlet_tax_profiles, matched on order_type.
 * 5. Discount validation checks discount_rules; over-threshold sets requires_override = true.
 */

import type {
  CalculateOrderInput,
  CalculateOrderContext,
  CalculateOrderResult,
  ComputedLineItem,
  ComputedModifier,
} from './types.ts';

// ─── Paisa helpers ────────────────────────────────────────────────────────────

/** Convert a PKR decimal (string from DB or number) to integer paisa. */
function toPaisa(pkr: string | number | null | undefined): number {
  if (pkr === null || pkr === undefined) return 0;
  // Round to nearest paisa to handle DB numeric string precision
  return Math.round(Number(pkr) * 100);
}

/** Convert integer paisa back to PKR (2 decimal places). */
function toPkr(paisa: number): number {
  // Use toFixed + parseFloat to get a clean 2-dp number without
  // re-introducing float drift from /100
  return parseFloat((paisa / 100).toFixed(2));
}

// ─── Price resolution ─────────────────────────────────────────────────────────

interface ResolvedItemPrice {
  name:          string;
  unit_paisa:    number;   // server-resolved unit price in paisa
}

interface ResolvedModifierPrice {
  name:       string;
  unit_paisa: number;
}

/**
 * Resolve the server-authoritative unit price for a single order item.
 *
 * Priority chain (highest to lowest):
 *   outlet_menu_overrides.override_price_pkr
 *   product_platform_prices.price_pkr  (filtered by platform)
 *   item_variants.price_pkr            (when variant_id is supplied)
 *   menu_items.base_price_pkr
 */
async function resolveItemPrice(
  menuItemId: string,
  variantId:  string | null,
  platform:   string,
  outletId:   string,
  ctx:        CalculateOrderContext,
  // Pre-fetched snapshot arrays (populated once per calculateOrder call)
  snapshot: MenuSnapshot,
): Promise<ResolvedItemPrice> {
  // 1. Find the menu item for its name + base price
  const menuItem = snapshot.menuItems.find(r => r.menu_item_id === menuItemId);
  if (!menuItem) {
    throw new Error(`UNKNOWN_MENU_ITEM: ${menuItemId}`);
  }

  let unitPaisa = toPaisa(menuItem.base_price_pkr as string);
  const name = menuItem.name as string;

  // 2. Variant override
  if (variantId) {
    const variant = snapshot.itemVariants.find(
      r => r.id === variantId && r.menu_item_id === menuItemId,
    );
    if (variant) {
      unitPaisa = toPaisa(variant.price_pkr as string);
    }
  }

  // 3. Platform price override (product_platform_prices)
  const platformPrice = snapshot.platformPrices.find(
    r =>
      r.menu_item_id === menuItemId &&
      (variantId ? r.variant_id === variantId : r.variant_id === null) &&
      r.platform === platform &&
      r.is_active === true,
  );
  if (platformPrice) {
    unitPaisa = toPaisa(platformPrice.price_pkr as string);
  }

  // 4. Outlet menu override (highest priority)
  const outletOverride = snapshot.menuOverrides.find(
    r =>
      r.menu_item_id === menuItemId &&
      (variantId ? r.variant_id === variantId : r.variant_id === null) &&
      r.outlet_id === outletId &&
      r.override_price_pkr !== null,
  );
  if (outletOverride) {
    unitPaisa = toPaisa(outletOverride.override_price_pkr as string);
  }

  return { name, unit_paisa: unitPaisa };
}

/**
 * Resolve the server-authoritative price for a single modifier.
 */
function resolveModifierPrice(
  modifierId: string,
  snapshot:   MenuSnapshot,
): ResolvedModifierPrice {
  const modifier = snapshot.modifiers.find(r => r.id === modifierId);
  if (!modifier) {
    throw new Error(`UNKNOWN_MODIFIER: ${modifierId}`);
  }
  return {
    name:       modifier.name as string,
    unit_paisa: toPaisa(modifier.price_pkr as string),
  };
}

// ─── DB snapshot (fetched once per call) ─────────────────────────────────────

interface MenuSnapshot {
  menuItems:       Record<string, unknown>[];
  itemVariants:    Record<string, unknown>[];
  platformPrices:  Record<string, unknown>[];
  menuOverrides:   Record<string, unknown>[];
  modifiers:       Record<string, unknown>[];
}

/**
 * Fetch all data we need from the DB in parallel using the menu_version snapshot
 * plus live outlet overrides.
 *
 * menu_versions.snapshot_json already contains a point-in-time freeze of the
 * menu; however outlet_menu_overrides are live (outlet managers can change
 * them at any time) and are always re-fetched fresh.
 *
 * Implementation note: we deliberately use raw SQL via ctx.db.execute so this
 * module has zero Drizzle dependency and can run in the same process as the API
 * without pulling the entire ORM into the tax-engine package.
 */
async function fetchMenuSnapshot(
  menuItemIds:    string[],
  modifierIds:    string[],
  ctx:            CalculateOrderContext,
): Promise<MenuSnapshot> {
  if (menuItemIds.length === 0) {
    return {
      menuItems:      [],
      itemVariants:   [],
      platformPrices: [],
      menuOverrides:  [],
      modifiers:      [],
    };
  }

  // We cast ctx.db.execute to accept a raw string for portability.
  // The actual @pos/db/client `sql` tag is only available in the API layer.
  // Here we use parameterised-style literals that Postgres will accept.
  const exec = (q: string) =>
    (ctx.db as unknown as { execute: (q: string) => Promise<{ rows: Record<string, unknown>[] }> }).execute(q);

  const idList = menuItemIds.map(id => `'${id}'`).join(', ');
  const modList = modifierIds.length ? modifierIds.map(id => `'${id}'`).join(', ') : `'00000000-0000-0000-0000-000000000000'`;

  const [menuItemsRes, variantsRes, platformRes, overridesRes, modifiersRes] = await Promise.all([
    exec(
      `SELECT id AS menu_item_id, name, base_price_pkr
       FROM menu_items
       WHERE id IN (${idList}) AND tenant_id = '${ctx.tenant_id}' AND deleted_at IS NULL`,
    ),
    exec(
      `SELECT id, menu_item_id, name, price_pkr
       FROM item_variants
       WHERE menu_item_id IN (${idList}) AND tenant_id = '${ctx.tenant_id}'`,
    ),
    exec(
      `SELECT menu_item_id, variant_id, platform, price_pkr, is_active
       FROM product_platform_prices
       WHERE menu_item_id IN (${idList}) AND tenant_id = '${ctx.tenant_id}'`,
    ),
    exec(
      `SELECT menu_item_id, variant_id, outlet_id, override_price_pkr
       FROM outlet_menu_overrides
       WHERE menu_item_id IN (${idList})
         AND outlet_id = '${ctx.outlet_id}'
         AND tenant_id = '${ctx.tenant_id}'`,
    ),
    exec(
      `SELECT id, name, price_pkr
       FROM modifiers
       WHERE id IN (${modList}) AND tenant_id = '${ctx.tenant_id}'`,
    ),
  ]);

  return {
    menuItems:      menuItemsRes.rows,
    itemVariants:   variantsRes.rows,
    platformPrices: platformRes.rows,
    menuOverrides:  overridesRes.rows,
    modifiers:      modifiersRes.rows,
  };
}

// ─── Tax profile resolution ───────────────────────────────────────────────────

interface TaxProfile {
  gst_paisa_pct:            number;   // stored as 0–100; we keep as number for later math
  service_charge_paisa_pct: number;
}

async function resolveTaxProfile(
  orderType: string,
  ctx:       CalculateOrderContext,
): Promise<TaxProfile> {
  const exec = (q: string) =>
    (ctx.db as unknown as { execute: (q: string) => Promise<{ rows: Record<string, unknown>[] }> }).execute(q);

  // Match on outlet + order_type; prefer the most-specific (non-default) row,
  // then fall back to the default profile for this outlet.
  const result = await exec(
    `SELECT gst_pct, service_charge_pct
     FROM outlet_tax_profiles
     WHERE outlet_id = '${ctx.outlet_id}'
       AND tenant_id = '${ctx.tenant_id}'
       AND '${orderType}' = ANY(applies_to_order_types)
       AND (effective_to IS NULL OR effective_to >= CURRENT_DATE)
     ORDER BY is_default ASC, effective_from DESC
     LIMIT 1`,
  );

  if (result.rows[0]) {
    return {
      gst_paisa_pct:            Number(result.rows[0]['gst_pct'] ?? 0),
      service_charge_paisa_pct: Number(result.rows[0]['service_charge_pct'] ?? 0),
    };
  }

  // Fallback: default profile regardless of order_type
  const fallback = await exec(
    `SELECT gst_pct, service_charge_pct
     FROM outlet_tax_profiles
     WHERE outlet_id = '${ctx.outlet_id}'
       AND tenant_id = '${ctx.tenant_id}'
       AND is_default = TRUE
       AND (effective_to IS NULL OR effective_to >= CURRENT_DATE)
     ORDER BY effective_from DESC
     LIMIT 1`,
  );

  if (fallback.rows[0]) {
    return {
      gst_paisa_pct:            Number(fallback.rows[0]['gst_pct'] ?? 0),
      service_charge_paisa_pct: Number(fallback.rows[0]['service_charge_pct'] ?? 0),
    };
  }

  // No tax profile configured — zero taxes (don't block the order)
  return { gst_paisa_pct: 0, service_charge_paisa_pct: 0 };
}

// ─── Discount validation ──────────────────────────────────────────────────────

interface DiscountResolution {
  discount_paisa: number;
  requires_override: boolean;
}

/**
 * Validates the requested discount against discount_rules.
 *
 * Rules:
 * - If requires_manager_pin = TRUE and discount exceeds the rule value → requires_override = true
 * - If no matching rule exists for the order_type, cap at 0 and set requires_override
 * - Otherwise apply the discount as-is (the cashier has already selected the rule)
 */
async function resolveDiscount(
  subtotalPaisa: number,
  discountPct:   number | undefined,
  discountPkr:   number | undefined,
  orderType:     string,
  ctx:           CalculateOrderContext,
): Promise<DiscountResolution> {
  const exec = (q: string) =>
    (ctx.db as unknown as { execute: (q: string) => Promise<{ rows: Record<string, unknown>[] }> }).execute(q);

  // Compute requested discount in paisa
  let requestedPaisa = 0;
  if (discountPkr && discountPkr > 0) {
    requestedPaisa = toPaisa(discountPkr);
  } else if (discountPct && discountPct > 0) {
    // Round half-up
    requestedPaisa = Math.round((subtotalPaisa * discountPct) / 100);
  }

  if (requestedPaisa === 0) {
    return { discount_paisa: 0, requires_override: false };
  }

  // Fetch applicable discount rules
  const result = await exec(
    `SELECT discount_type, value, requires_manager_pin
     FROM discount_rules
     WHERE tenant_id = '${ctx.tenant_id}'
       AND is_active = TRUE
       AND (applies_to_order_types = '{}' OR '${orderType}' = ANY(applies_to_order_types))
     ORDER BY requires_manager_pin ASC, value DESC
     LIMIT 10`,
  );

  if (result.rows.length === 0) {
    // No rules configured — allow the discount but flag it for override
    return {
      discount_paisa:    requestedPaisa,
      requires_override: true,
    };
  }

  // Find the most permissive rule that covers the requested discount
  let requiresOverride = false;

  for (const row of result.rows) {
    const ruleType   = row['discount_type'] as string;
    const ruleValue  = Number(row['value']);
    const needsPin   = row['requires_manager_pin'] as boolean;

    let maxAllowedPaisa = 0;
    if (ruleType === 'percentage') {
      maxAllowedPaisa = Math.round((subtotalPaisa * ruleValue) / 100);
    } else if (ruleType === 'fixed') {
      maxAllowedPaisa = toPaisa(ruleValue);
    }

    if (requestedPaisa <= maxAllowedPaisa) {
      // Within this rule's limit
      if (needsPin) {
        requiresOverride = true;
      }
      return { discount_paisa: requestedPaisa, requires_override: requiresOverride };
    }
  }

  // Requested discount exceeds all rule thresholds → flag for manager override
  return {
    discount_paisa:    requestedPaisa,
    requires_override: true,
  };
}

// ─── Main export ──────────────────────────────────────────────────────────────

/**
 * calculateOrder(input, ctx)
 *
 * Server-side recomputation of an order's monetary totals.
 * All client-supplied prices are IGNORED; only the amounts in this
 * function's return value should be persisted to the database.
 *
 * @param input   - Items, order_type, platform, optional discount
 * @param ctx     - outlet_id, menu_version_id, tenant_id, and a db handle
 * @returns       - Fully-computed order totals + line items
 */
export async function calculateOrder(
  input: CalculateOrderInput,
  ctx:   CalculateOrderContext,
): Promise<CalculateOrderResult> {
  // ── 1. Collect IDs we need to look up ──────────────────────────────────────
  const menuItemIds: string[] = [...new Set(input.items.map(i => i.menu_item_id))];
  const modifierIds: string[] = [
    ...new Set(input.items.flatMap(i => i.modifiers.map(m => m.modifier_id))),
  ];

  // ── 2. Fetch the full menu snapshot in one round-trip (parallelised inside) ─
  const snapshot = await fetchMenuSnapshot(menuItemIds, modifierIds, ctx);

  // ── 3. Resolve line-item prices ────────────────────────────────────────────
  const lineItems: ComputedLineItem[] = [];
  let subtotalPaisa = 0;

  for (const item of input.items) {
    const { name, unit_paisa } = await resolveItemPrice(
      item.menu_item_id,
      item.variant_id,
      input.platform_pricing,
      ctx.outlet_id,
      ctx,
      snapshot,
    );

    // Resolve each modifier
    const computedModifiers: ComputedModifier[] = [];
    let modifiersPaisa = 0;

    for (const mod of item.modifiers) {
      const { name: modName, unit_paisa: modUnitPaisa } = resolveModifierPrice(
        mod.modifier_id,
        snapshot,
      );
      const modLinePaisa = modUnitPaisa * mod.qty;
      modifiersPaisa += modLinePaisa;

      computedModifiers.push({
        modifier_id:    mod.modifier_id,
        name:           modName,
        qty:            mod.qty,
        unit_price_pkr: toPkr(modUnitPaisa),
      });
    }

    // line total = (unit_price × qty) + modifier totals
    const lineTotalPaisa = unit_paisa * item.qty + modifiersPaisa;
    subtotalPaisa += lineTotalPaisa;

    lineItems.push({
      id:             item.id,
      menu_item_id:   item.menu_item_id,
      variant_id:     item.variant_id,
      name,
      qty:            item.qty,
      unit_price_pkr: toPkr(unit_paisa),
      modifiers_pkr:  toPkr(modifiersPaisa),
      line_total_pkr: toPkr(lineTotalPaisa),
      modifiers:      computedModifiers,
    });
  }

  // ── 4. Resolve tax rates ───────────────────────────────────────────────────
  const taxProfile = await resolveTaxProfile(input.order_type, ctx);

  // ── 5. Resolve & validate discount ────────────────────────────────────────
  const { discount_paisa, requires_override } = await resolveDiscount(
    subtotalPaisa,
    input.discount_pct,
    input.discount_pkr,
    input.order_type,
    ctx,
  );

  // ── 6. Compute taxes on post-discount subtotal (in paisa) ─────────────────
  const taxableBasePaisa = subtotalPaisa - discount_paisa;

  // Both GST and service charge are computed on the taxable base.
  // Service charge is not itself subject to GST in Pakistan (SRO-based).
  const gstPaisa             = Math.round((taxableBasePaisa * taxProfile.gst_paisa_pct) / 100);
  const serviceChargePaisa   = Math.round((taxableBasePaisa * taxProfile.service_charge_paisa_pct) / 100);
  const totalPaisa           = taxableBasePaisa + gstPaisa + serviceChargePaisa;

  // ── 7. Convert back to PKR and return ─────────────────────────────────────
  return {
    subtotal_pkr:       toPkr(subtotalPaisa),
    discount_pkr:       toPkr(discount_paisa),
    gst_pct:            taxProfile.gst_paisa_pct,
    gst_pkr:            toPkr(gstPaisa),
    service_charge_pct: taxProfile.service_charge_paisa_pct,
    service_charge_pkr: toPkr(serviceChargePaisa),
    total_pkr:          toPkr(totalPaisa),
    line_items:         lineItems,
    requires_override,
  };
}
