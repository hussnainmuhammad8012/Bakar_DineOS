/**
 * Per-outlet waste / damage recording with audit trail.
 */
import type { FastifyPluginAsync } from "fastify";
import { randomUUID } from "crypto";
import { getPool } from "@pos/db/client";
import { RecordWasteSchema } from "@pos/validators/api/inventory";
import {
  decrementOutletBalance,
  requireOutletAssignment,
} from "./outlet-balance.js";

const WASTE_ROLES = new Set([
  "owner",
  "manager",
  "admin",
  "outlet_manager",
  "store_keeper",
  "inventory",
]);

const wasteRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/waste", async (req, reply) => {
    const authUser = (req as any).authUser ?? (req as any).user;
    const tenantId: string = authUser?.tenantId ?? authUser?.tenant_id;
    const outletId = (req as any).query?.outlet_id as string | undefined;
    const limit = Math.min(Number((req as any).query?.limit ?? 100), 500);

    const pool = getPool();
    const params: unknown[] = [tenantId];
    let sql = `
      SELECT w.*, ii.display_name AS item_name, ii.base_unit,
             u.full_name AS recorded_by_name, o.name AS outlet_name
      FROM waste_logs w
      JOIN inventory_items ii ON ii.id = w.inventory_item_id AND ii.tenant_id = w.tenant_id
      JOIN outlets o ON o.id = w.outlet_id AND o.tenant_id = w.tenant_id
      LEFT JOIN users u ON u.id = w.recorded_by
      WHERE w.tenant_id = $1
    `;
    if (outletId) {
      params.push(outletId);
      sql += ` AND w.outlet_id = $${params.length}`;
    }
    sql += ` ORDER BY w.occurred_at DESC LIMIT $${params.length + 1}`;
    params.push(limit);

    const { rows } = await pool.query(sql, params);
    return reply.send({ data: rows });
  });

  fastify.post("/waste", async (req, reply) => {
    const authUser = (req as any).authUser ?? (req as any).user;
    const tenantId: string = authUser?.tenantId ?? authUser?.tenant_id;
    const userId: string = authUser?.id;
    const roleKeys: string[] = authUser?.roleKeys ?? authUser?.role_keys ?? [];

    if (!roleKeys.some((r) => WASTE_ROLES.has(r))) {
      return reply.code(403).send({
        error: { code: "FORBIDDEN", message: "Not authorized to record waste/damage." },
      });
    }

    const body = RecordWasteSchema.parse(req.body);
    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const balance = await requireOutletAssignment(
        client,
        tenantId,
        body.outlet_id,
        body.inventory_item_id,
      );
      const wac = Number(balance.wavg_cost_per_base_unit ?? 0);
      const costPkr = body.qty * wac;
      const movementId = randomUUID();
      const movementType =
        body.category === "damage" ? "damage" : "waste";

      await client.query(
        `
        INSERT INTO inventory_movements (
          id, tenant_id, outlet_id, inventory_item_id, occurred_at,
          movement_type, direction, qty, cost_at_movement, wac_snapshot, reason, performed_by
        ) VALUES ($1, $2, $3, $4, now(), $5, 'out', $6, $7, $8, $9, $10)
        `,
        [
          movementId,
          tenantId,
          body.outlet_id,
          body.inventory_item_id,
          movementType,
          body.qty,
          costPkr,
          wac,
          body.reason,
          userId,
        ],
      );

      await decrementOutletBalance(
        client,
        tenantId,
        body.outlet_id,
        body.inventory_item_id,
        body.qty,
      );

      const { rows } = await client.query(
        `
        INSERT INTO waste_logs (
          id, tenant_id, outlet_id, inventory_item_id, qty, cost_pkr,
          category, reason, movement_id, recorded_by, occurred_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, now())
        RETURNING *
        `,
        [
          randomUUID(),
          tenantId,
          body.outlet_id,
          body.inventory_item_id,
          body.qty,
          costPkr.toFixed(2),
          body.category,
          body.reason,
          movementId,
          userId,
        ],
      );

      await client.query("COMMIT");
      return reply.code(201).send(rows[0]);
    } catch (err: unknown) {
      await client.query("ROLLBACK");
      if ((err as { code?: string }).code === "ITEM_NOT_ASSIGNED") {
        return reply.code(422).send({
          error: {
            code: "ITEM_NOT_ASSIGNED",
            message: "Item must be assigned to this outlet before recording waste.",
          },
        });
      }
      throw err;
    } finally {
      client.release();
    }
  });
};

export default wasteRoutes;
