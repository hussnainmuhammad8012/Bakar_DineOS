/**
 * Shared helpers for per-outlet inventory balances.
 */
import type { PoolClient } from "pg";

export async function getOutletBalance(
  client: PoolClient,
  tenantId: string,
  outletId: string,
  inventoryItemId: string,
): Promise<{
  id: string;
  current_stock: string;
  wavg_cost_per_base_unit: string;
} | null> {
  const res = await client.query(
    `
    SELECT id, current_stock, wavg_cost_per_base_unit
    FROM inventory_item_outlets
    WHERE tenant_id = $1 AND outlet_id = $2 AND inventory_item_id = $3 AND is_active = true
    LIMIT 1
    `,
    [tenantId, outletId, inventoryItemId],
  );
  return (res.rows[0] as {
    id: string;
    current_stock: string;
    wavg_cost_per_base_unit: string;
  }) ?? null;
}

export async function requireOutletAssignment(
  client: PoolClient,
  tenantId: string,
  outletId: string,
  inventoryItemId: string,
): Promise<{ id: string; current_stock: string; wavg_cost_per_base_unit: string }> {
  const row = await getOutletBalance(client, tenantId, outletId, inventoryItemId);
  if (!row) {
    throw Object.assign(new Error("ITEM_NOT_ASSIGNED"), {
      code: "ITEM_NOT_ASSIGNED",
      message: "Inventory item is not assigned to this outlet.",
    });
  }
  return row;
}

export async function updateOutletBalanceWac(
  client: PoolClient,
  tenantId: string,
  outletId: string,
  inventoryItemId: string,
  qtyDelta: number,
  unitCost: number,
): Promise<{ newWac: number; wacAtGrn: number }> {
  const balance = await requireOutletAssignment(
    client,
    tenantId,
    outletId,
    inventoryItemId,
  );
  const currentStock = Number(balance.current_stock ?? 0);
  const currentWac = Number(balance.wavg_cost_per_base_unit ?? 0);
  const denom = currentStock + qtyDelta;
  const newWac =
    denom === 0
      ? currentWac
      : (currentStock * currentWac + qtyDelta * unitCost) / denom;

  await client.query(
    `
    UPDATE inventory_item_outlets
    SET
      current_stock = current_stock + $1,
      wavg_cost_per_base_unit = CASE
        WHEN current_stock + $1 = 0 THEN wavg_cost_per_base_unit
        ELSE $2
      END,
      updated_at = now()
    WHERE tenant_id = $3 AND outlet_id = $4 AND inventory_item_id = $5
    `,
    [qtyDelta, newWac, tenantId, outletId, inventoryItemId],
  );

  return { newWac, wacAtGrn: currentWac };
}

export async function decrementOutletBalance(
  client: PoolClient,
  tenantId: string,
  outletId: string,
  inventoryItemId: string,
  qty: number,
): Promise<number> {
  const res = await client.query(
    `
    UPDATE inventory_item_outlets
    SET current_stock = current_stock - $1, updated_at = now()
    WHERE tenant_id = $2 AND outlet_id = $3 AND inventory_item_id = $4 AND is_active = true
    RETURNING current_stock
    `,
    [qty, tenantId, outletId, inventoryItemId],
  );
  if (!res.rows[0]) {
    throw Object.assign(new Error("ITEM_NOT_ASSIGNED"), {
      code: "ITEM_NOT_ASSIGNED",
      message: "Inventory item is not assigned to this outlet.",
    });
  }
  return Number(res.rows[0].current_stock ?? 0);
}

export async function setOutletBalance(
  client: PoolClient,
  tenantId: string,
  outletId: string,
  inventoryItemId: string,
  newQty: number,
): Promise<void> {
  await client.query(
    `
    UPDATE inventory_item_outlets
    SET current_stock = $1, updated_at = now()
    WHERE tenant_id = $2 AND outlet_id = $3 AND inventory_item_id = $4
    `,
    [newQty, tenantId, outletId, inventoryItemId],
  );
}
