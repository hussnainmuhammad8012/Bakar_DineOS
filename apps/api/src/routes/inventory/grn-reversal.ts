import type { FastifyPluginAsync } from "fastify";
import { getPool } from "@pos/db/client";
import { randomUUID } from "crypto";

const grnReversalRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post("/grn/:id/reverse", async (req, reply) => {
    const authUser = (req as any).user ?? (req as any).authUser;
    const tenantId: string = authUser?.tenant_id ?? authUser?.tenantId;
    const userId: string = authUser?.id;
    const { id } = (req as any).params as { id: string };
    const body: any = req.body ?? {};
    const reason = body.reason ?? "GRN reversal";

    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const mRes = await client.query(
        `
        SELECT id, tenant_id, outlet_id, inventory_item_id, qty, cost_at_movement, occurred_at
          FROM inventory_movements
         WHERE id = $1
           AND tenant_id = $2
           AND movement_type = 'purchase'
           AND direction = 'in'
         LIMIT 1
        `,
        [id, tenantId],
      );
      const movement = mRes.rows[0] as
        | {
            id: string;
            outlet_id: string;
            inventory_item_id: string;
            qty: string;
            cost_at_movement: string | null;
          }
        | undefined;
      if (!movement) {
        await client.query("ROLLBACK");
        return reply.code(404).send({
          error: { code: "GRN_NOT_FOUND", message: "Purchase movement not found." },
        });
      }

      const alreadyReversed = await client.query(
        `
        SELECT id
          FROM inventory_movements
         WHERE tenant_id = $1
           AND reversal_of_movement_id = $2
         LIMIT 1
        `,
        [tenantId, id],
      );
      if (alreadyReversed.rows.length > 0) {
        await client.query("ROLLBACK");
        return reply.code(409).send({
          error: {
            code: "GRN_ALREADY_REVERSED",
            message: "This purchase movement has already been reversed.",
          },
        });
      }

      const itemRes = await client.query(
        `
        SELECT id, current_stock, wavg_cost_per_base_unit
          FROM inventory_item_outlets
         WHERE inventory_item_id = $1 AND outlet_id = $2 AND tenant_id = $3
         LIMIT 1
        `,
        [movement.inventory_item_id, movement.outlet_id, tenantId],
      );
      const item = itemRes.rows[0] as
        | { current_stock: string; wavg_cost_per_base_unit: string }
        | undefined;
      if (!item) {
        await client.query("ROLLBACK");
        return reply.code(404).send({
          error: { code: "ITEM_NOT_FOUND", message: "Inventory item not found." },
        });
      }

      const qty = Number(movement.qty ?? 0);
      const currentStock = Number(item.current_stock ?? 0);
      if (qty <= 0 || currentStock < qty) {
        await client.query("ROLLBACK");
        return reply.code(422).send({
          error: {
            code: "INSUFFICIENT_STOCK_FOR_REVERSAL",
            message: "Cannot reverse GRN because current stock is insufficient.",
          },
        });
      }

      const purchaseWacSnapshot = Number(
        movement.cost_at_movement ?? item.wavg_cost_per_base_unit ?? 0,
      );
      const currentWac = Number(item.wavg_cost_per_base_unit ?? 0);
      const newStock = currentStock - qty;
      const numerator = currentStock * currentWac - qty * purchaseWacSnapshot;
      const newWac = newStock > 0 ? numerator / newStock : 0;

      const reversalMovementId = randomUUID();
      await client.query(
        `
        INSERT INTO inventory_movements (
          id, tenant_id, outlet_id, inventory_item_id,
          occurred_at, movement_type, direction, qty, cost_at_movement, reason, reversal_of_movement_id
        ) VALUES ($1, $2, $3, $4, now(), 'purchase_reversal', 'out', $5, $6, $7, $8)
        `,
        [
          reversalMovementId,
          tenantId,
          movement.outlet_id,
          movement.inventory_item_id,
          qty,
          purchaseWacSnapshot,
          reason,
          movement.id,
        ],
      );

      await client.query(
        `
        UPDATE inventory_item_outlets
           SET current_stock = $1,
               wavg_cost_per_base_unit = $2,
               updated_at = now()
         WHERE inventory_item_id = $3 AND outlet_id = $4 AND tenant_id = $5
        `,
        [newStock, newWac.toFixed(4), movement.inventory_item_id, movement.outlet_id, tenantId],
      );

      await client.query("COMMIT");
      return reply.code(201).send({
        success: true,
        reversed_movement_id: reversalMovementId,
        stock_after: newStock,
        wac_after: Number(newWac.toFixed(4)),
        reversed_by: userId,
      });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  });
};

export default grnReversalRoutes;
