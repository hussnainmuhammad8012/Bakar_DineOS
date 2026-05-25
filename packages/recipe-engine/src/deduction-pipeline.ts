/**
 * packages/recipe-engine/src/deduction-pipeline.ts
 *
 * Core inventory deduction pipeline (Part 11.1).
 *
 * Triggered by the worker when an order moves to 'paid'.
 * Handles FIFO batch tracking and Weighted Average stock valuation.
 */
import type { ClientBase } from 'pg';
import type { OrderItem, ResolvedDeduction, DeductionResult, BatchAllocation } from './types.ts';
import { convertUnit } from './units.ts';

/**
 * Main entry point for inventory deduction.
 * MUST be run inside a transaction (ClientBase).
 */
export async function executeDeduction(
  tx: ClientBase,
  tenantId: string,
  outletId: string,
  orderId: string,
  orderItems: OrderItem[],
  occurredAt: Date,
  onNegativeStock?: (event: {
    tenant_id: string;
    outlet_id: string;
    order_id: string;
    inventory_item_id: string;
    current_stock: number;
  }) => Promise<void> | void,
): Promise<void> {
  
  const deductions = new Map<string, ResolvedDeduction>();

  // 1. Resolve recipes for all items
  for (const item of orderItems) {
    await resolveAndAccumulate(tx, tenantId, outletId, item, deductions);
  }

  // 2. Execute deductions for each ingredient
  for (const [inventoryItemId, deduction] of deductions.entries()) {
    const qty = deduction.gross_quantity;
    if (qty <= 0) continue;

    let totalCost = 0;

    if (deduction.costing_method === 'fifo') {
      // Pull from inventory_batches (FIFO)
      const allocations = await deductFifoBatches(tx, tenantId, outletId, inventoryItemId, qty);
      for (const alloc of allocations) {
        totalCost += alloc.qty_deducted * alloc.unit_cost;
      }
    } else {
      // Weighted Average
      totalCost = qty * deduction.wavg_cost;
    }

    // 3. Insert inventory_movement
    await tx.query(`
      INSERT INTO inventory_movements (
        tenant_id, outlet_id, inventory_item_id, occurred_at, movement_type, direction, qty, cost_at_movement, reason
      ) VALUES ($1, $2, $3, $4, 'consumed', 'out', $5, $6, $8)
    `, [tenantId, outletId, inventoryItemId, occurredAt, qty, totalCost, orderId, `Order deduction for order #${orderId}`]);

    // 4. Atomic decrement of current_stock
    const stockRes = await tx.query(`
      UPDATE inventory_item_outlets
      SET current_stock = current_stock - $1, updated_at = now()
      WHERE inventory_item_id = $2 AND outlet_id = $3 AND tenant_id = $4 AND is_active = true
      RETURNING current_stock
    `, [qty, inventoryItemId, outletId, tenantId]);

    const currentStock = Number(stockRes.rows[0]?.current_stock ?? 0);
    if (currentStock < 0 && onNegativeStock) {
      await onNegativeStock({
        tenant_id: tenantId,
        outlet_id: outletId,
        order_id: orderId,
        inventory_item_id: inventoryItemId,
        current_stock: currentStock,
      });
    }

    // 5. Check Low Stock (handled in worker / async to avoid blocking TX)
  }
}

/**
 * Resolves recipe for an order item (including variants and modifiers)
 * and accumulates the raw ingredient quantities into the map.
 */
async function resolveAndAccumulate(
  tx: ClientBase,
  tenantId: string,
  outletId: string,
  orderItem: OrderItem,
  accumulator: Map<string, ResolvedDeduction>
) {
  // Find recipe ID for item or variant using proper fallback chain
  let recipeId: string | null = null;
  
  if (orderItem.variant_id) {
    const { rows } = await tx.query(
      `SELECT id FROM recipes WHERE variant_id = $1 AND tenant_id = $2 AND is_active = true`,
      [orderItem.variant_id, tenantId]
    );
    recipeId = rows[0]?.id || null;
  }
  
  if (!recipeId) {
    const { rows } = await tx.query(
      `SELECT id FROM recipes WHERE menu_item_id = $1 AND variant_id IS NULL AND tenant_id = $2 AND is_active = true`,
      [orderItem.menu_item_id, tenantId]
    );
    recipeId = rows[0]?.id || null;
  }

  if (recipeId) {
    await accumulateRecipe(tx, tenantId, outletId, recipeId, orderItem.qty, accumulator);
  }
}

async function accumulateRecipe(
  tx: ClientBase,
  tenantId: string,
  outletId: string,
  recipeId: string,
  multiplier: number,
  accumulator: Map<string, ResolvedDeduction>
) {
  const { rows: recipeInfo } = await tx.query(`SELECT yield_qty FROM recipes WHERE id = $1`, [recipeId]);
  if (!recipeInfo.length) return;
  
  const yieldQty = Number(recipeInfo[0].yield_qty) || 1;
  const factor = multiplier / yieldQty;

    const { rows: ingredients } = await tx.query(`
    SELECT ri.inventory_item_id, ri.qty, ri.unit, ri.waste_factor_pct,
           ii.stocking_unit, ii.valuation_method, ii.custom_conversions,
           COALESCE(io.wavg_cost_per_base_unit, ii.wavg_cost_per_base_unit) AS wavg_cost_per_base_unit
    FROM recipe_ingredients ri
    JOIN inventory_items ii ON ii.id = ri.inventory_item_id
    LEFT JOIN inventory_item_outlets io
      ON io.inventory_item_id = ii.id AND io.tenant_id = ii.tenant_id AND io.outlet_id = $3
    WHERE ri.recipe_id = $1 AND ri.tenant_id = $2
  `, [recipeId, tenantId, outletId]);

  for (const ing of ingredients) {
    const density = ing.custom_conversions?.density_grams_per_ml;
    
    // Convert recipe unit to stocking unit using custom units dictionary
    const qtyInStockingUnit = convertUnit(Number(ing.qty), ing.unit, ing.stocking_unit, density, ing.custom_conversions);
    
    // Apply waste factor
    const grossQty = qtyInStockingUnit * factor * (1 + (Number(ing.waste_factor_pct) / 100));

    const existing = accumulator.get(ing.inventory_item_id);
    if (existing) {
      existing.gross_quantity += grossQty;
    } else {
      accumulator.set(ing.inventory_item_id, {
        inventory_item_id: ing.inventory_item_id,
        gross_quantity: grossQty,
        costing_method: ing.valuation_method === 'fifo' ? 'fifo' : 'wavg',
        wavg_cost: Number(ing.wavg_cost_per_base_unit),
      });
    }
  }
}

/**
 * Deduct qty from oldest batches first.
 * If qty exceeds available batches, the remainder is deducted at 0 cost (or last known cost).
 */
async function deductFifoBatches(
  tx: ClientBase,
  tenantId: string,
  outletId: string,
  inventoryItemId: string,
  qtyToDeduct: number
): Promise<BatchAllocation[]> {
  let remaining = qtyToDeduct;
  const allocations: BatchAllocation[] = [];

  const { rows: batches } = await tx.query(`
    SELECT id, remaining_qty, cost_per_unit
    FROM inventory_batches
    WHERE inventory_item_id = $1 AND tenant_id = $2 AND outlet_id = $3 AND remaining_qty > 0
    ORDER BY received_at ASC
    FOR UPDATE
  `, [inventoryItemId, tenantId, outletId]);

  for (const batch of batches) {
    if (remaining <= 0) break;

    const available = Number(batch.remaining_qty);
    const take = Math.min(available, remaining);
    
    allocations.push({
      batch_id: batch.id,
      qty_deducted: take,
      unit_cost: Number(batch.cost_per_unit)
    });

    await tx.query(`
      UPDATE inventory_batches
      SET remaining_qty = remaining_qty - $1
      WHERE id = $2
    `, [take, batch.id]);

    remaining -= take;
  }

  // If there's still remaining (stock went negative), record it as a dummy allocation at last known wavg cost
  if (remaining > 0) {
    const { rows: ii } = await tx.query(
      `SELECT wavg_cost_per_base_unit FROM inventory_item_outlets
       WHERE inventory_item_id = $1 AND outlet_id = $2 AND tenant_id = $3 LIMIT 1`,
      [inventoryItemId, outletId, tenantId],
    );
    allocations.push({
      batch_id: 'no-batch-available',
      qty_deducted: remaining,
      unit_cost: Number(ii[0]?.wavg_cost_per_base_unit || 0)
    });
  }

  return allocations;
}
