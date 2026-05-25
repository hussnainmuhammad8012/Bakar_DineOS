/**
 * Per-outlet inventory assignment routes.
 */
import type { FastifyPluginAsync } from "fastify";
import { randomUUID } from "crypto";
import { getPool } from "@pos/db/client";
import {
  AssignInventorySchema,
  BulkAssignInventorySchema,
  PatchAssignmentSchema,
} from "@pos/validators/api/inventory";
import {
  requireOutletAssignment,
  updateOutletBalanceWac,
} from "./outlet-balance.js";

const ASSIGN_ROLES = new Set(["owner", "manager", "admin", "brand_hq", "outlet_manager"]);

function canAssign(roleKeys: string[]): boolean {
  return roleKeys.some((r) => ASSIGN_ROLES.has(r));
}

function resolveOutletFilter(
  outletScope: "all" | string[],
  requestedOutletId?: string,
): string | null {
  if (!requestedOutletId) return null;
  if (outletScope === "all") return requestedOutletId;
  if (Array.isArray(outletScope) && outletScope.includes(requestedOutletId)) {
    return requestedOutletId;
  }
  return null;
}

const assignmentRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/assignments", async (req, reply) => {
    const authUser = (req as any).authUser ?? (req as any).user;
    const tenantId: string = authUser?.tenantId ?? authUser?.tenant_id;
    const outletScope = authUser?.outletScope ?? authUser?.outlet_scope ?? "all";
    const outletId = (req as any).query?.outlet_id as string | undefined;

    if (!outletId) {
      return reply.code(400).send({
        error: { code: "OUTLET_ID_REQUIRED", message: "outlet_id query param is required." },
      });
    }

    const allowed = resolveOutletFilter(outletScope, outletId);
    if (!allowed) {
      return reply.code(403).send({
        error: { code: "FORBIDDEN", message: "Outlet not in your scope." },
      });
    }

    const pool = getPool();
    const { rows } = await pool.query(
      `
      SELECT
        io.*,
        ii.display_name,
        ii.sku,
        ii.base_unit,
        ii.stocking_unit,
        ii.kind,
        o.name AS outlet_name
      FROM inventory_item_outlets io
      JOIN inventory_items ii ON ii.id = io.inventory_item_id AND ii.tenant_id = io.tenant_id
      JOIN outlets o ON o.id = io.outlet_id AND o.tenant_id = io.tenant_id
      WHERE io.tenant_id = $1 AND io.outlet_id = $2 AND io.is_active = true
      ORDER BY ii.display_name ASC
      `,
      [tenantId, outletId],
    );
    return reply.send({ data: rows });
  });

  fastify.post("/assignments", async (req, reply) => {
    const authUser = (req as any).authUser ?? (req as any).user;
    const tenantId: string = authUser?.tenantId ?? authUser?.tenant_id;
    const userId: string = authUser?.id;
    const roleKeys: string[] = authUser?.roleKeys ?? authUser?.role_keys ?? [];

    if (!canAssign(roleKeys)) {
      return reply.code(403).send({
        error: { code: "FORBIDDEN", message: "Owner or manager role required." },
      });
    }

    const bulkParsed = BulkAssignInventorySchema.safeParse(req.body);
    let outletId: string;
    let items: Array<{ inventory_item_id: string; opening_qty?: number | undefined; unit_cost?: number | undefined }>;
    let reorderPoint: number | undefined;
    let reorderQty: number | undefined;

    if (bulkParsed.success) {
      outletId = bulkParsed.data.outlet_id;
      items = bulkParsed.data.items;
    } else {
      const singleParsed = AssignInventorySchema.safeParse(req.body);
      if (!singleParsed.success) {
        return reply.code(422).send({
          error: { code: "VALIDATION_ERROR", message: "Invalid assignment payload." },
        });
      }
      outletId = singleParsed.data.outlet_id;
      reorderPoint = singleParsed.data.reorder_point;
      reorderQty = singleParsed.data.reorder_qty;
      const row: { inventory_item_id: string; opening_qty?: number; unit_cost?: number } = {
        inventory_item_id: singleParsed.data.inventory_item_id,
      };
      if (singleParsed.data.opening_qty !== undefined) row.opening_qty = singleParsed.data.opening_qty;
      if (singleParsed.data.unit_cost !== undefined) row.unit_cost = singleParsed.data.unit_cost;
      items = [row];
    }

    const outletScope = authUser?.outletScope ?? authUser?.outlet_scope ?? "all";
    if (!resolveOutletFilter(outletScope, outletId)) {
      return reply.code(403).send({
        error: { code: "FORBIDDEN", message: "Outlet not in your scope." },
      });
    }

    const pool = getPool();
    const client = await pool.connect();
    const created: unknown[] = [];

    try {
      await client.query("BEGIN");

      for (const item of items) {
        const existing = await client.query(
          `
          SELECT id FROM inventory_item_outlets
          WHERE tenant_id = $1 AND outlet_id = $2 AND inventory_item_id = $3
          LIMIT 1
          `,
          [tenantId, outletId, item.inventory_item_id],
        );

        let assignmentId: string;
        if (existing.rows[0]) {
          assignmentId = (existing.rows[0] as { id: string }).id;
          await client.query(
            `
            UPDATE inventory_item_outlets
            SET is_active = true, updated_at = now(),
                reorder_point = COALESCE($1, reorder_point),
                reorder_qty = COALESCE($2, reorder_qty)
            WHERE id = $3 AND tenant_id = $4
            `,
            [reorderPoint ?? null, reorderQty ?? null, assignmentId, tenantId],
          );
        } else {
          const ins = await client.query(
            `
            INSERT INTO inventory_item_outlets (
              id, tenant_id, outlet_id, inventory_item_id, is_active,
              reorder_point, reorder_qty, assigned_by
            ) VALUES ($1, $2, $3, $4, true, $5, $6, $7)
            RETURNING *
            `,
            [
              randomUUID(),
              tenantId,
              outletId,
              item.inventory_item_id,
              reorderPoint ?? 0,
              reorderQty ?? 0,
              userId,
            ],
          );
          assignmentId = (ins.rows[0] as { id: string }).id;
          created.push(ins.rows[0]);
        }

        const openingQty = Number(item.opening_qty ?? 0);
        if (openingQty > 0) {
          const unitCost = Number(item.unit_cost ?? 0);
          await requireOutletAssignment(
            client,
            tenantId,
            outletId,
            item.inventory_item_id,
          );
          const { newWac, wacAtGrn } = await updateOutletBalanceWac(
            client,
            tenantId,
            outletId,
            item.inventory_item_id,
            openingQty,
            unitCost,
          );

          await client.query(
            `
            INSERT INTO inventory_movements (
              id, tenant_id, outlet_id, inventory_item_id, occurred_at,
              movement_type, direction, qty, cost_at_movement, wac_snapshot, reason, performed_by
            ) VALUES ($1, $2, $3, $4, now(), 'opening', 'in', $5, $6, $7, $8, $9)
            `,
            [
              randomUUID(),
              tenantId,
              outletId,
              item.inventory_item_id,
              openingQty,
              newWac,
              wacAtGrn,
              "Opening stock on branch assignment",
              userId,
            ],
          );

          await client.query(
            `
            INSERT INTO inventory_batches (
              id, tenant_id, outlet_id, inventory_item_id,
              received_qty, remaining_qty, cost_per_unit, received_at
            ) VALUES ($1, $2, $3, $4, $5, $5, $6, now())
            `,
            [
              randomUUID(),
              tenantId,
              outletId,
              item.inventory_item_id,
              openingQty,
              unitCost,
            ],
          );
        }
      }

      await client.query("COMMIT");
      return reply.code(201).send({ success: true, data: created });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  });

  fastify.patch("/assignments/:id", async (req, reply) => {
    const authUser = (req as any).authUser ?? (req as any).user;
    const tenantId: string = authUser?.tenantId ?? authUser?.tenant_id;
    const roleKeys: string[] = authUser?.roleKeys ?? authUser?.role_keys ?? [];
    const { id } = (req as any).params as { id: string };
    const patch = PatchAssignmentSchema.parse(req.body);

    if (!canAssign(roleKeys)) {
      return reply.code(403).send({
        error: { code: "FORBIDDEN", message: "Owner or manager role required." },
      });
    }

    const pool = getPool();
    const { rows } = await pool.query(
      `
      UPDATE inventory_item_outlets
      SET
        reorder_point = COALESCE($1, reorder_point),
        reorder_qty = COALESCE($2, reorder_qty),
        is_active = COALESCE($3, is_active),
        updated_at = now()
      WHERE id = $4 AND tenant_id = $5
      RETURNING *
      `,
      [patch.reorder_point ?? null, patch.reorder_qty ?? null, patch.is_active ?? null, id, tenantId],
    );

    if (!rows[0]) {
      return reply.code(404).send({
        error: { code: "NOT_FOUND", message: "Assignment not found." },
      });
    }
    return reply.send(rows[0]);
  });

  fastify.delete("/assignments/:id", async (req, reply) => {
    const authUser = (req as any).authUser ?? (req as any).user;
    const tenantId: string = authUser?.tenantId ?? authUser?.tenant_id;
    const roleKeys: string[] = authUser?.roleKeys ?? authUser?.role_keys ?? [];
    const { id } = (req as any).params as { id: string };

    if (!roleKeys.some((r) => ["owner", "admin"].includes(r))) {
      return reply.code(403).send({
        error: { code: "FORBIDDEN", message: "Owner role required to remove assignments." },
      });
    }

    const pool = getPool();
    const row = await pool.query(
      `SELECT current_stock FROM inventory_item_outlets WHERE id = $1 AND tenant_id = $2`,
      [id, tenantId],
    );
    if (!row.rows[0]) {
      return reply.code(404).send({
        error: { code: "NOT_FOUND", message: "Assignment not found." },
      });
    }
    if (Number((row.rows[0] as { current_stock: string }).current_stock) !== 0) {
      return reply.code(422).send({
        error: {
          code: "STOCK_NOT_ZERO",
          message: "Cannot deactivate assignment while stock is non-zero.",
        },
      });
    }

    await pool.query(
      `UPDATE inventory_item_outlets SET is_active = false, updated_at = now() WHERE id = $1 AND tenant_id = $2`,
      [id, tenantId],
    );
    return reply.send({ success: true });
  });
};

export default assignmentRoutes;
