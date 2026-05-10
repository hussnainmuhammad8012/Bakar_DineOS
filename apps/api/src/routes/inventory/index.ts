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

const inventoryRoutes: FastifyPluginAsync = async (fastify) => {
  await fastify.register(stockCountRoutes);
  await fastify.register(grnReversalRoutes);
  await fastify.register(registerTransferRoutes);

  // ─── Inventory Items ──────────────────────────────────────────────────────

  fastify.get("/items", async (req, reply) => {
    const tenantId: string =
      (req as any).user?.tenant_id ?? (req as any).authUser?.tenantId;
    const pool = getPool();
    const { rows } = await pool.query(
      `
      SELECT * FROM inventory_items
      WHERE tenant_id = $1 AND is_active = true
      ORDER BY display_name ASC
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
        tenant_id, outlet_id, sku, display_name, display_name_ur,
        kind, base_unit, stocking_unit, conversion_to_base
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `,
      [
        tenantId,
        body.outlet_id || null,
        body.sku,
        body.display_name,
        body.display_name_ur,
        body.kind,
        body.base_unit,
        body.stocking_unit,
        body.conversion_to_base || 1,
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
        sku = $1, display_name = $2, display_name_ur = $3,
        kind = $4, base_unit = $5, stocking_unit = $6, conversion_to_base = $7,
        reorder_point = $8, reorder_qty = $9, updated_at = now()
      WHERE id = $10 AND tenant_id = $11
      RETURNING *
    `,
      [
        body.sku,
        body.display_name,
        body.display_name_ur,
        body.kind,
        body.base_unit,
        body.stocking_unit,
        body.conversion_to_base,
        body.reorder_point,
        body.reorder_qty,
        id,
        tenantId,
      ],
    );
    return reply.send(rows[0]);
  });

  // ─── Recipes ──────────────────────────────────────────────────────────────

  fastify.get("/recipes", async (req, reply) => {
    const tenantId: string =
      (req as any).user?.tenant_id ?? (req as any).authUser?.tenantId;
    const pool = getPool();
    const { rows } = await pool.query(
      `
      SELECT * FROM recipes
      WHERE tenant_id = $1 AND is_active = true
    `,
      [tenantId],
    );
    return reply.send({ data: rows });
  });

  fastify.post("/recipes", async (req, reply) => {
    const tenantId: string =
      (req as any).user?.tenant_id ?? (req as any).authUser?.tenantId;
    const body: any = req.body;
    const pool = getPool();

    const { rows } = await pool.query(
      `
      INSERT INTO recipes (tenant_id, display_name, yield_quantity, consumption_mode, notes)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `,
      [
        tenantId,
        body.display_name,
        body.yield_quantity || 1,
        body.consumption_mode || "per_order",
        body.notes,
      ],
    );

    const recipe = rows[0];

    if (body.ingredients && Array.isArray(body.ingredients)) {
      for (const ing of body.ingredients) {
        await pool.query(
          `
          INSERT INTO recipe_ingredients (tenant_id, recipe_id, inventory_item_id, base_qty, unit, waste_factor_pct)
          VALUES ($1, $2, $3, $4, $5, $6)
        `,
          [
            tenantId,
            recipe.id,
            ing.inventory_item_id,
            ing.base_qty,
            ing.unit,
            ing.waste_factor_pct || 0,
          ],
        );
      }
    }

    return reply.code(201).send(recipe);
  });

  // ─── Receive Stock (purchase receipt) ────────────────────────────────────

  fastify.post("/items/:id/receive", async (req, reply) => {
    const tenantId: string =
      (req as any).user?.tenant_id ?? (req as any).authUser?.tenantId;
    const userId: string =
      (req as any).user?.id ?? (req as any).authUser?.id;
    const { id } = (req as any).params;
    const body: any = req.body;
    const qty = Number(body.qty ?? 0);
    const unitCost = Number(body.unit_cost ?? 0);
    const pool = getPool();

    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const itemRes = await client.query(
        `
        SELECT current_stock, wavg_cost_per_base_unit
        FROM inventory_items
        WHERE id = $1 AND tenant_id = $2
        LIMIT 1
      `,
        [id, tenantId],
      );
      const item = itemRes.rows[0] as
        | { current_stock: string; wavg_cost_per_base_unit: string }
        | undefined;
      if (!item) {
        await client.query("ROLLBACK");
        return reply.code(404).send({
          error: { code: "NOT_FOUND", message: "Inventory item not found." },
        });
      }

      const currentStock = Number(item.current_stock ?? 0);
      const currentWac = Number(item.wavg_cost_per_base_unit ?? 0);
      const denom = currentStock + qty;
      const newWac =
        denom === 0
          ? currentWac
          : (currentStock * currentWac + qty * unitCost) / denom;

      const wacAtGrn = currentWac;
      const movementId = randomUUID();
      await client.query(
        `
        INSERT INTO inventory_movements
          (id, tenant_id, outlet_id, inventory_item_id, occurred_at, kind, direction, qty, cost_at_movement, wac_snapshot, reason)
        VALUES ($1, $2, $3, $4, now(), 'purchase', 'in', $5, $6, $7, $8)
      `,
        [movementId, tenantId, body.outlet_id || null, id, qty, newWac, wacAtGrn, body.notes ?? "Manual receive"],
      );

      await client.query(
        `
        UPDATE inventory_items
        SET
          current_stock = current_stock + $1,
          wavg_cost_per_base_unit = CASE
            WHEN current_stock + $1 = 0 THEN wavg_cost_per_base_unit
            ELSE ((current_stock * wavg_cost_per_base_unit) + ($1 * $2)) / (current_stock + $1)
          END,
          updated_at = now()
        WHERE id = $3 AND tenant_id = $4
      `,
        [qty, unitCost, id, tenantId],
      );

      // GRN record for WAC traceability (MISSING_FEATURES_REGISTER §7.12)
      await client.query(
        `
        INSERT INTO grn_records (id, tenant_id, outlet_id, purchase_order_id, inventory_item_id,
          received_qty, wac_at_grn, unit_cost_pkr, received_by, received_at, notes)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, now(), $10)
      `,
        [randomUUID(), tenantId, body.outlet_id || null, body.purchase_order_id || null, id, qty, wacAtGrn, unitCost, userId, body.notes ?? "Manual receive"],
      );

      await client.query(
        `
        INSERT INTO ingredient_batches
          (tenant_id, inventory_item_id, qty_received, qty_remaining, unit_cost, received_at)
        VALUES ($1, $2, $3, $3, $4, now())
      `,
        [tenantId, id, qty, unitCost],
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
    const limit = Math.min(Number((req as any).query?.limit ?? 100), 500);
    const pool = getPool();

    const { rows } = await pool.query(
      `
      SELECT im.*, ii.display_name as item_name, ii.stocking_unit
      FROM inventory_movements im
      JOIN inventory_items ii ON ii.id = im.inventory_item_id
      WHERE im.tenant_id = $1
      ORDER BY im.occurred_at DESC
      LIMIT $2
    `,
      [tenantId, limit],
    );
    return reply.send({ data: rows });
  });

  // ─── Stock adjustment (write-off / waste) ────────────────────────────────

  fastify.post("/items/:id/adjust", async (req, reply) => {
    const tenantId: string =
      (req as any).user?.tenant_id ?? (req as any).authUser?.tenantId;
    const { id } = (req as any).params;
    const body: any = req.body;
    const delta = Number(body.qty ?? 0);
    const pool = getPool();

    const itemRows = await pool.query(
      `
      SELECT wavg_cost_per_base_unit
      FROM inventory_items
      WHERE id = $1 AND tenant_id = $2
      LIMIT 1
    `,
      [id, tenantId],
    );
    const item = itemRows.rows[0] as { wavg_cost_per_base_unit: string } | undefined;
    if (!item) {
      return reply.code(404).send({
        error: { code: "NOT_FOUND", message: "Inventory item not found." },
      });
    }
    const movementCost = Number(item.wavg_cost_per_base_unit ?? 0);

    await pool.query(
      `
      INSERT INTO inventory_movements
        (tenant_id, outlet_id, inventory_item_id, occurred_at, kind, direction, qty, cost_at_movement, reason)
      VALUES ($1, NULL, $2, now(), $3, $4, $5, $6, $7)
    `,
      [
        tenantId,
        id,
        body.kind ?? "adjustment",
        delta >= 0 ? "in" : "out",
        Math.abs(delta),
        movementCost,
        body.reason ?? "Manual adjustment",
      ],
    );

    await pool.query(
      `
      UPDATE inventory_items
      SET current_stock = current_stock + $1, updated_at = now()
      WHERE id = $2 AND tenant_id = $3
    `,
      [delta, id, tenantId],
    );

    return reply.send({ success: true });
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
    const pool = getPool();
    const { rows } = await pool.query(
      `
      SELECT po.*, s.name as vendor_name
      FROM purchase_orders po
      JOIN suppliers s ON s.id = po.supplier_id
      WHERE po.tenant_id = $1
      ORDER BY po.created_at DESC
    `,
      [tenantId],
    );
    return reply.send({ data: rows });
  });

  fastify.post("/purchase-orders", async (req, reply) => {
    const authUser = (req as any).user || (req as any).authUser;
    const tenantId: string = authUser?.tenant_id || authUser?.tenantId;
    const body: any = req.body;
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
          body.outlet_id || null,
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
