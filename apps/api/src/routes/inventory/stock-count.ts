import type { FastifyPluginAsync } from "fastify";
import { getPool } from "@pos/db/client";
import { randomUUID } from "crypto";

const stockCountRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post("/stock-counts", async (req, reply) => {
    const authUser = (req as any).user ?? (req as any).authUser;
    const tenantId: string = authUser?.tenant_id ?? authUser?.tenantId;
    const userId: string = authUser?.id;
    const body: any = req.body ?? {};
    const outletId: string = body.outlet_id;

    if (!outletId) {
      return reply.code(400).send({
        error: { code: "OUTLET_ID_REQUIRED", message: "outlet_id is required." },
      });
    }

    const pool = getPool();
    const { rows } = await pool.query(
      `
      INSERT INTO stock_counts (id, tenant_id, outlet_id, status, counted_by)
      VALUES ($1, $2, $3, 'open', $4)
      RETURNING *
      `,
      [randomUUID(), tenantId, outletId, userId],
    );
    return reply.code(201).send(rows[0]);
  });

  fastify.post("/stock-counts/:id/lines", async (req, reply) => {
    const authUser = (req as any).user ?? (req as any).authUser;
    const tenantId: string = authUser?.tenant_id ?? authUser?.tenantId;
    const { id } = (req as any).params as { id: string };
    const body: any = req.body ?? {};
    const lines = Array.isArray(body.lines) ? body.lines : [];
    if (lines.length === 0) {
      return reply.code(400).send({
        error: { code: "LINES_REQUIRED", message: "lines[] is required." },
      });
    }

    for (const line of lines) {
      if (line.system_qty !== undefined) {
        return reply.code(422).send({
          error: {
            code: "BLIND_COUNT_VIOLATION",
            message: "system_qty is not accepted in blind stock counts.",
          },
        });
      }
    }

    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const countRow = await client.query(
        `
        SELECT id, status
          FROM stock_counts
         WHERE id = $1 AND tenant_id = $2
         LIMIT 1
        `,
        [id, tenantId],
      );
      const count = countRow.rows[0] as { id: string; status: string } | undefined;
      if (!count) {
        await client.query("ROLLBACK");
        return reply.code(404).send({
          error: { code: "NOT_FOUND", message: "Stock count not found." },
        });
      }
      if (count.status !== "open") {
        await client.query("ROLLBACK");
        return reply.code(409).send({
          error: {
            code: "STOCK_COUNT_NOT_OPEN",
            message: "Lines can only be added while stock count is open.",
          },
        });
      }

      for (const line of lines) {
        const countedQty = Number(line.counted_qty);
        if (!line.inventory_item_id || Number.isNaN(countedQty)) {
          await client.query("ROLLBACK");
          return reply.code(422).send({
            error: {
              code: "INVALID_LINE",
              message: "Each line must include inventory_item_id and counted_qty.",
            },
          });
        }

        await client.query(
          `
          INSERT INTO stock_count_lines (
            id, tenant_id, stock_count_id, inventory_item_id, counted_qty
          ) VALUES ($1, $2, $3, $4, $5)
          `,
          [randomUUID(), tenantId, id, line.inventory_item_id, countedQty],
        );
      }

      await client.query("COMMIT");
      return { success: true, inserted: lines.length };
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  });

  fastify.post("/stock-counts/:id/submit", async (req, reply) => {
    const authUser = (req as any).user ?? (req as any).authUser;
    const tenantId: string = authUser?.tenant_id ?? authUser?.tenantId;
    const { id } = (req as any).params as { id: string };
    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const countRows = await client.query(
        `
        SELECT id, outlet_id, status
          FROM stock_counts
         WHERE id = $1 AND tenant_id = $2
         LIMIT 1
        `,
        [id, tenantId],
      );
      const count = countRows.rows[0] as
        | { id: string; outlet_id: string; status: string }
        | undefined;
      if (!count) {
        await client.query("ROLLBACK");
        return reply.code(404).send({
          error: { code: "NOT_FOUND", message: "Stock count not found." },
        });
      }
      if (count.status !== "open") {
        await client.query("ROLLBACK");
        return reply.code(409).send({
          error: {
            code: "STOCK_COUNT_NOT_OPEN",
            message: "Only open counts can be submitted.",
          },
        });
      }

      await client.query(`DELETE FROM stock_count_variances WHERE stock_count_id = $1`, [
        id,
      ]);

      const lines = await client.query(
        `
        SELECT l.inventory_item_id, l.counted_qty,
               COALESCE(io.current_stock, 0) AS current_stock,
               COALESCE(io.wavg_cost_per_base_unit, 0) AS wavg_cost_per_base_unit
          FROM stock_count_lines l
          JOIN stock_counts sc ON sc.id = l.stock_count_id AND sc.tenant_id = l.tenant_id
          LEFT JOIN inventory_item_outlets io
            ON io.inventory_item_id = l.inventory_item_id
           AND io.tenant_id = l.tenant_id
           AND io.outlet_id = sc.outlet_id
         WHERE l.stock_count_id = $1
           AND l.tenant_id = $2
        `,
        [id, tenantId],
      );

      if (lines.rows.length === 0) {
        await client.query("ROLLBACK");
        return reply.code(422).send({
          error: {
            code: "NO_LINES",
            message: "Cannot submit stock count without lines.",
          },
        });
      }

      for (const line of lines.rows as Record<string, unknown>[]) {
        const systemQty = Number(line["current_stock"] ?? 0);
        const countedQty = Number(line["counted_qty"] ?? 0);
        const varianceQty = countedQty - systemQty;
        const wac = Number(line["wavg_cost_per_base_unit"] ?? 0);
        const varianceCost = varianceQty * wac;

        await client.query(
          `
          INSERT INTO stock_count_variances (
            id, tenant_id, stock_count_id, inventory_item_id,
            system_qty, counted_qty, variance_qty, variance_cost_pkr
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
          `,
          [
            randomUUID(),
            tenantId,
            id,
            line["inventory_item_id"],
            systemQty,
            countedQty,
            varianceQty,
            varianceCost.toFixed(2),
          ],
        );
      }

      await client.query(
        `
        UPDATE stock_counts
           SET status = 'submitted', submitted_at = now()
         WHERE id = $1 AND tenant_id = $2
        `,
        [id, tenantId],
      );

      await client.query("COMMIT");
      return { success: true, submitted: true };
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  });

  fastify.post("/stock-counts/:id/approve", async (req, reply) => {
    const authUser = (req as any).user ?? (req as any).authUser;
    const tenantId: string = authUser?.tenant_id ?? authUser?.tenantId;
    const userId: string = authUser?.id;
    const { id } = (req as any).params as { id: string };
    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const countRows = await client.query(
        `
        SELECT id, outlet_id, status
          FROM stock_counts
         WHERE id = $1 AND tenant_id = $2
         LIMIT 1
        `,
        [id, tenantId],
      );
      const count = countRows.rows[0] as
        | { id: string; outlet_id: string; status: string }
        | undefined;
      if (!count) {
        await client.query("ROLLBACK");
        return reply.code(404).send({
          error: { code: "NOT_FOUND", message: "Stock count not found." },
        });
      }
      if (count.status !== "submitted") {
        await client.query("ROLLBACK");
        return reply.code(409).send({
          error: {
            code: "STOCK_COUNT_NOT_SUBMITTED",
            message: "Only submitted counts can be approved.",
          },
        });
      }

      const variances = await client.query(
        `
        SELECT id, inventory_item_id, variance_qty, counted_qty
          FROM stock_count_variances
         WHERE stock_count_id = $1 AND tenant_id = $2
        `,
        [id, tenantId],
      );

      for (const v of variances.rows as Record<string, unknown>[]) {
        const varianceQty = Number(v["variance_qty"] ?? 0);
        const countedQty = Number(v["counted_qty"] ?? 0);
        const movementDirection = varianceQty >= 0 ? "in" : "out";
        const movementQty = Math.abs(varianceQty);

        await client.query(
          `
          UPDATE inventory_item_outlets
             SET current_stock = $1,
                 updated_at = now()
           WHERE inventory_item_id = $2 AND outlet_id = $3 AND tenant_id = $4
          `,
          [countedQty, v["inventory_item_id"], count.outlet_id, tenantId],
        );

        if (movementQty > 0) {
          const movementId = randomUUID();
          const itemCost = await client.query(
            `
            SELECT wavg_cost_per_base_unit
              FROM inventory_item_outlets
             WHERE inventory_item_id = $1 AND outlet_id = $2 AND tenant_id = $3
             LIMIT 1
            `,
            [v["inventory_item_id"], count.outlet_id, tenantId],
          );
          const movementCost = Number(
            itemCost.rows[0]?.wavg_cost_per_base_unit ?? 0,
          );
          await client.query(
            `
            INSERT INTO inventory_movements (
              id, tenant_id, outlet_id, inventory_item_id,
              occurred_at, movement_type, direction, qty, cost_at_movement, reason
            ) VALUES ($1, $2, $3, $4, now(), 'stock_count', $5, $6, $7, 'Stock count variance approval')
            `,
            [
              movementId,
              tenantId,
              count.outlet_id,
              v["inventory_item_id"],
              movementDirection,
              movementQty,
              movementCost,
            ],
          );

          await client.query(
            `
            UPDATE stock_count_variances
               SET adjustment_id = $1
             WHERE id = $2
            `,
            [movementId, v["id"]],
          );
        }
      }

      await client.query(
        `
        UPDATE stock_counts
           SET status = 'approved',
               reviewed_by = $1,
               approved_at = now()
         WHERE id = $2 AND tenant_id = $3
        `,
        [userId, id, tenantId],
      );

      await client.query("COMMIT");
      return { success: true, approved: true };
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  });
};

export default stockCountRoutes;
