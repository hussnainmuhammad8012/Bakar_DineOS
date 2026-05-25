/**
 * apps/api/src/routes/inventory/index.ts
 *
 * Inventory & Recipe CRUD API (Part 11)
 */
import type { FastifyPluginAsync } from "fastify";
import { randomUUID } from "crypto";
import { getPool } from "@pos/db/client";
import stockCountRoutes from "./stock-count.ts";
import grnReversalRoutes from "./grn-reversal.ts";
import { registerTransferRoutes } from "./transfers.ts";
import assignmentRoutes from "./assignments.ts";
import wasteRoutes from "./waste.ts";
import { ReceiveStockSchema, AdjustStockSchema } from "@pos/validators/api/inventory";
import {
  requireOutletAssignment,
  updateOutletBalanceWac,
  decrementOutletBalance,
} from "./outlet-balance.js";

const inventoryRoutes: FastifyPluginAsync = async (fastify) => {
  await fastify.register(stockCountRoutes);
  await fastify.register(grnReversalRoutes);
  await fastify.register(registerTransferRoutes);
  await fastify.register(assignmentRoutes);
  await fastify.register(wasteRoutes);

  // ─── Inventory Items (catalog) ────────────────────────────────────────────

  fastify.get("/items", async (req, reply) => {
    const tenantId: string =
      (req as any).user?.tenant_id ?? (req as any).authUser?.tenantId;
    const outletId = (req as any).query?.outlet_id as string | undefined;
    const pool = getPool();

    if (outletId) {
      const { rows } = await pool.query(
        `
        SELECT
          ii.*,
          io.id AS assignment_id,
          io.current_stock,
          io.reorder_point,
          io.reorder_qty,
          io.wavg_cost_per_base_unit,
          io.outlet_id
        FROM inventory_item_outlets io
        JOIN inventory_items ii ON ii.id = io.inventory_item_id AND ii.tenant_id = io.tenant_id
        WHERE io.tenant_id = $1 AND io.outlet_id = $2 AND io.is_active = true AND ii.is_active = true
        ORDER BY ii.display_name ASC
        `,
        [tenantId, outletId],
      );
      return reply.send({ data: rows });
    }

    const { rows } = await pool.query(
      `
      SELECT
        ii.*,
        COALESCE(SUM(io.current_stock), 0) AS total_stock,
        COUNT(io.id) FILTER (WHERE io.is_active) AS assigned_outlet_count
      FROM inventory_items ii
      LEFT JOIN inventory_item_outlets io ON io.inventory_item_id = ii.id AND io.tenant_id = ii.tenant_id
      WHERE ii.tenant_id = $1 AND ii.is_active = true
      GROUP BY ii.id
      ORDER BY ii.display_name ASC
      `,
      [tenantId],
    );
    return reply.send({ data: rows });
  });

  fastify.post("/items", async (req, reply) => {
    const tenantId: string =
      (req as any).user?.tenant_id ?? (req as any).authUser?.tenantId;
    const body: any = req.body;
    const pool = getPool();

    const { rows } = await pool.query(
      `
      INSERT INTO inventory_items (
        tenant_id, sku, display_name,
        kind, base_unit, stocking_unit, conversion_to_base,
        reorder_point, reorder_qty, wavg_cost_per_base_unit, valuation_method, custom_conversions
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *
    `,
      [
        tenantId,
        body.sku,
        body.display_name,
        body.kind,
        body.base_unit,
        body.stocking_unit,
        body.conversion_to_base || 1,
        body.reorder_point || 0,
        body.reorder_qty || 0,
        body.wavg_cost_per_base_unit || 0,
        body.valuation_method || "wac",
        body.custom_conversions || {},
      ],
    );
    return reply.code(201).send(rows[0]);
  });

  fastify.patch("/items/:id", async (req, reply) => {
    const tenantId: string =
      (req as any).user?.tenant_id ?? (req as any).authUser?.tenantId;
    const { id } = (req as any).params;
    const body: any = req.body;
    const pool = getPool();

    const { rows } = await pool.query(
      `
      UPDATE inventory_items
      SET
        sku = $1, display_name = $2,
        kind = $3, base_unit = $4, stocking_unit = $5, conversion_to_base = $6,
        valuation_method = $7, custom_conversions = $8, updated_at = now()
      WHERE id = $9 AND tenant_id = $10
      RETURNING *
    `,
      [
        body.sku,
        body.display_name,
        body.kind,
        body.base_unit,
        body.stocking_unit,
        body.conversion_to_base,
        body.valuation_method || "wac",
        body.custom_conversions || {},
        id,
        tenantId,
      ],
    );
    return reply.send(rows[0]);
  });

  // ─── Receive Stock (purchase receipt) ────────────────────────────────────

  fastify.post("/items/:id/receive", async (req, reply) => {
    const tenantId: string =
      (req as any).user?.tenant_id ?? (req as any).authUser?.tenantId;
    const userId: string =
      (req as any).user?.id ?? (req as any).authUser?.id;
    const { id } = (req as any).params;
    const body = ReceiveStockSchema.parse(req.body);
    const qty = body.qty;
    const unitCost = body.unit_cost;
    const outletId = body.outlet_id;
    const pool = getPool();

    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const itemRes = await client.query(
        `SELECT id FROM inventory_items WHERE id = $1 AND tenant_id = $2 LIMIT 1`,
        [id, tenantId],
      );
      if (!itemRes.rows[0]) {
        await client.query("ROLLBACK");
        return reply.code(404).send({
          error: { code: "NOT_FOUND", message: "Inventory item not found." },
        });
      }

      try {
        await requireOutletAssignment(client, tenantId, outletId, id);
      } catch {
        await client.query("ROLLBACK");
        return reply.code(422).send({
          error: {
            code: "ITEM_NOT_ASSIGNED",
            message: "Assign this item to the outlet before receiving stock.",
          },
        });
      }

      const { newWac, wacAtGrn } = await updateOutletBalanceWac(
        client,
        tenantId,
        outletId,
        id,
        qty,
        unitCost,
      );

      const movementId = randomUUID();
      await client.query(
        `
        INSERT INTO inventory_movements
          (id, tenant_id, outlet_id, inventory_item_id, occurred_at, movement_type, direction, qty, cost_at_movement, wac_snapshot, reason, performed_by)
        VALUES ($1, $2, $3, $4, now(), 'purchase', 'in', $5, $6, $7, $8, $9)
        `,
        [
          movementId,
          tenantId,
          outletId,
          id,
          qty,
          newWac,
          wacAtGrn,
          body.notes ?? "Manual receive",
          userId,
        ],
      );

      await client.query(
        `
        INSERT INTO grn_records (id, tenant_id, outlet_id, purchase_order_id, inventory_item_id,
          received_qty, wac_at_grn, unit_cost_pkr, received_by, received_at, notes)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, now(), $10)
        `,
        [
          randomUUID(),
          tenantId,
          outletId,
          body.purchase_order_id || null,
          id,
          qty,
          wacAtGrn,
          unitCost,
          userId,
          body.notes ?? "Manual receive",
        ],
      );

      await client.query(
        `
        INSERT INTO inventory_batches
          (id, tenant_id, outlet_id, inventory_item_id, received_qty, remaining_qty, cost_per_unit, received_at)
        VALUES ($1, $2, $3, $4, $5, $5, $6, now())
        `,
        [randomUUID(), tenantId, outletId, id, qty, unitCost],
      );

      await client.query("COMMIT");
      return reply.code(201).send({ success: true });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  });

  // ─── Movements log ────────────────────────────────────────────────────────

  fastify.get("/movements", async (req, reply) => {
    const tenantId: string =
      (req as any).user?.tenant_id ?? (req as any).authUser?.tenantId;
    const outletId = (req as any).query?.outlet_id as string | undefined;
    const limit = Math.min(Number((req as any).query?.limit ?? 100), 500);
    const pool = getPool();

    const params: unknown[] = [tenantId];
    let sql = `
      SELECT im.*, ii.display_name as item_name, ii.stocking_unit, o.name AS outlet_name
      FROM inventory_movements im
      JOIN inventory_items ii ON ii.id = im.inventory_item_id
      JOIN outlets o ON o.id = im.outlet_id AND o.tenant_id = im.tenant_id
      WHERE im.tenant_id = $1
    `;
    if (outletId) {
      params.push(outletId);
      sql += ` AND im.outlet_id = $${params.length}`;
    }
    sql += ` ORDER BY im.occurred_at DESC LIMIT $${params.length + 1}`;
    params.push(limit);

    const { rows } = await pool.query(sql, params);
    return reply.send({ data: rows });
  });

  // ─── Stock adjustment ─────────────────────────────────────────────────────

  fastify.post("/items/:id/adjust", async (req, reply) => {
    const tenantId: string =
      (req as any).user?.tenant_id ?? (req as any).authUser?.tenantId;
    const userId: string =
      (req as any).user?.id ?? (req as any).authUser?.id;
    const { id } = (req as any).params;
    const body = AdjustStockSchema.parse(req.body);
    const delta = body.qty;
    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const balance = await requireOutletAssignment(
        client,
        tenantId,
        body.outlet_id,
        id,
      );
      const movementCost = Number(balance.wavg_cost_per_base_unit ?? 0);
      const movementType = body.kind === "damage" ? "damage" : body.kind === "waste" ? "waste" : "adjustment";

      await client.query(
        `
        INSERT INTO inventory_movements
          (tenant_id, outlet_id, inventory_item_id, occurred_at, movement_type, direction, qty, cost_at_movement, reason, performed_by)
        VALUES ($1, $2, $3, now(), $4, $5, $6, $7, $8, $9)
        `,
        [
          tenantId,
          body.outlet_id,
          id,
          movementType,
          delta >= 0 ? "in" : "out",
          Math.abs(delta),
          movementCost,
          body.reason,
          userId,
        ],
      );

      if (delta < 0) {
        await decrementOutletBalance(client, tenantId, body.outlet_id, id, Math.abs(delta));
      } else {
        await updateOutletBalanceWac(
          client,
          tenantId,
          body.outlet_id,
          id,
          delta,
          movementCost,
        );
      }

      await client.query("COMMIT");
      return reply.send({ success: true });
    } catch (err: unknown) {
      await client.query("ROLLBACK");
      if ((err as { code?: string }).code === "ITEM_NOT_ASSIGNED") {
        return reply.code(422).send({
          error: {
            code: "ITEM_NOT_ASSIGNED",
            message: "Item must be assigned to this outlet.",
          },
        });
      }
      throw err;
    } finally {
      client.release();
    }
  });

  // ─── Vendors (Suppliers) ──────────────────────────────────────────────────

  fastify.get("/vendors", async (req, reply) => {
    const tenantId: string =
      (req as any).user?.tenant_id ?? (req as any).authUser?.tenantId;
    const pool = getPool();
    const { rows } = await pool.query(
      `
      SELECT * FROM suppliers WHERE tenant_id = $1 AND is_active = true ORDER BY name ASC
    `,
      [tenantId],
    );
    return reply.send({ data: rows });
  });

  fastify.post("/vendors", async (req, reply) => {
    const tenantId: string =
      (req as any).user?.tenant_id ?? (req as any).authUser?.tenantId;
    const body: any = req.body;
    const pool = getPool();
    const { rows } = await pool.query(
      `
      INSERT INTO suppliers (tenant_id, name, contact_name, phone, email, address, ntn, payment_terms_days)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `,
      [
        tenantId,
        body.name,
        body.contact_name,
        body.phone,
        body.email,
        body.address,
        body.ntn,
        body.payment_terms_days || 0,
      ],
    );
    return reply.code(201).send(rows[0]);
  });

  fastify.patch("/vendors/:id", async (req, reply) => {
    const tenantId: string =
      (req as any).user?.tenant_id ?? (req as any).authUser?.tenantId;
    const { id } = (req as any).params;
    const body: any = req.body;
    const pool = getPool();
    const { rows } = await pool.query(
      `
      UPDATE suppliers
      SET name = $1, contact_name = $2, phone = $3, email = $4, address = $5, ntn = $6, payment_terms_days = $7, updated_at = now()
      WHERE id = $8 AND tenant_id = $9
      RETURNING *
    `,
      [
        body.name,
        body.contact_name,
        body.phone,
        body.email,
        body.address,
        body.ntn,
        body.payment_terms_days,
        id,
        tenantId,
      ],
    );
    return reply.send(rows[0]);
  });

  // ─── Purchase Orders ──────────────────────────────────────────────────────

  fastify.get("/purchase-orders", async (req, reply) => {
    const tenantId: string =
      (req as any).user?.tenant_id ?? (req as any).authUser?.tenantId;
    const outletId = (req as any).query?.outlet_id as string | undefined;
    const pool = getPool();
    const params: unknown[] = [tenantId];
    let sql = `
      SELECT po.*, s.name as vendor_name, o.name AS outlet_name
      FROM purchase_orders po
      JOIN suppliers s ON s.id = po.supplier_id
      JOIN outlets o ON o.id = po.outlet_id
      WHERE po.tenant_id = $1
    `;
    if (outletId) {
      params.push(outletId);
      sql += ` AND po.outlet_id = $${params.length}`;
    }
    sql += ` ORDER BY po.created_at DESC`;

    const { rows } = await pool.query(sql, params);
    return reply.send({ data: rows });
  });

  fastify.post("/purchase-orders", async (req, reply) => {
    const authUser = (req as any).user || (req as any).authUser;
    const tenantId: string = authUser?.tenant_id || authUser?.tenantId;
    const body: any = req.body;

    if (!body.outlet_id) {
      return reply.code(400).send({
        error: { code: "OUTLET_ID_REQUIRED", message: "outlet_id is required for purchase orders." },
      });
    }

    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const { rows: poRows } = await client.query(
        `
        INSERT INTO purchase_orders (tenant_id, outlet_id, supplier_id, po_number, status, expected_delivery_date, total_pkr, notes, created_by)
        VALUES ($1, $2, $3, $4, 'draft', $5, $6, $7, $8)
        RETURNING *
      `,
        [
          tenantId,
          body.outlet_id,
          body.supplier_id,
          body.po_number,
          body.expected_delivery_date,
          body.total_pkr,
          body.notes,
          authUser?.id,
        ],
      );

      const po = poRows[0];

      if (body.items && Array.isArray(body.items)) {
        for (const item of body.items) {
          await client.query(
            `
            INSERT INTO purchase_order_items (tenant_id, purchase_order_id, inventory_item_id, ordered_qty, unit_price_pkr, total_pkr)
            VALUES ($1, $2, $3, $4, $5, $6)
          `,
            [
              tenantId,
              po.id,
              item.inventory_item_id,
              item.ordered_qty,
              item.unit_price_pkr,
              item.ordered_qty * item.unit_price_pkr,
            ],
          );
        }
      }

      await client.query("COMMIT");
      return reply.code(201).send(po);
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  });
};

export default inventoryRoutes;
