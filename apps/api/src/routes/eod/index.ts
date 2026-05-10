/**
 * End-of-Day (EOD) / Z-Report routes — TRANSFORMATION_PLAN Phase 5
 * POST /eod/generate, POST /eod/sign-off, POST /eod/reopen
 */
import type { FastifyPluginAsync } from "fastify";
import { getPool } from "@pos/db/client";
import { EodGenerateSchema, EodSignOffSchema, EodReopenSchema } from "@pos/validators/api/cash";
import { auditWrite } from "../../middleware/audit-write.ts";

const eodRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/reports", async (request, reply) => {
    const { tenantId } = request.authUser;
    const pool = getPool();
    try {
      const { rows } = await pool.query(
        `SELECT id, tenant_id, outlet_id, business_day_id, generated_by, signed_off_by,
                total_sales, total_refunds, total_voids, total_cancels,
                cash_expected, cash_actual, variance, status, generated_at, signed_off_at
         FROM z_reports
         WHERE tenant_id = $1
         ORDER BY generated_at DESC
         LIMIT 50`,
        [tenantId],
      );
      return reply.send({ data: rows });
    } catch (err) {
      request.log.error({ err }, "Failed to list Z-Reports");
      return reply.code(500).send({ error: "Internal Server Error" });
    }
  });

  fastify.post("/generate", async (request, reply) => {
    const { tenantId, id: userId, roleKeys } = request.authUser;
    const body = EodGenerateSchema.parse(request.body);

    const pool = getPool();

    // Prerequisites: all shifts closed, all registers closed, no open orders, no pending voids
    // Run outside transaction so eod_blockers are persisted even on failure.
    const openShifts = await pool.query(
      `SELECT id FROM user_shift_sessions
       WHERE tenant_id = $1 AND outlet_id = $2 AND ended_at IS NULL
       LIMIT 1`,
      [tenantId, body.outlet_id],
    );
    if (openShifts.rows.length > 0) {
      await pool.query(
        `INSERT INTO eod_blockers (id, tenant_id, outlet_id, blocker_type, description, created_at)
         VALUES (gen_random_uuid(), $1, $2, 'open_shift', 'Active shift sessions found.', now())`,
        [tenantId, body.outlet_id],
      );
      return reply.code(422).send({ error: { code: "OPEN_SHIFTS", message: "All shifts must be closed before generating Z-Report." } });
    }

    const openRegisters = await pool.query(
      `SELECT id FROM cash_drawer_sessions
       WHERE tenant_id = $1 AND outlet_id = $2 AND closed_at IS NULL
       LIMIT 1`,
      [tenantId, body.outlet_id],
    );
    if (openRegisters.rows.length > 0) {
      await pool.query(
        `INSERT INTO eod_blockers (id, tenant_id, outlet_id, blocker_type, description, created_at)
         VALUES (gen_random_uuid(), $1, $2, 'unreconciled_payments', 'Open cash drawer sessions found.', now())`,
        [tenantId, body.outlet_id],
      );
      return reply.code(422).send({ error: { code: "OPEN_REGISTERS", message: "All registers must be closed before generating Z-Report." } });
    }

    const openOrders = await pool.query(
      `SELECT id FROM orders
       WHERE tenant_id = $1 AND outlet_id = $2 AND status IN ('open', 'pending', 'preparing')
       LIMIT 1`,
      [tenantId, body.outlet_id],
    );
    if (openOrders.rows.length > 0) {
      await pool.query(
        `INSERT INTO eod_blockers (id, tenant_id, outlet_id, blocker_type, description, created_at)
         VALUES (gen_random_uuid(), $1, $2, 'aggregator_orders_pending', 'Open or preparing orders found.', now())`,
        [tenantId, body.outlet_id],
      );
      return reply.code(422).send({ error: { code: "OPEN_ORDERS", message: "All orders must be settled before generating Z-Report." } });
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      // Verify business day exists and belongs to tenant
      const bdRes = await client.query(
        `SELECT id, outlet_id, status, closed_at FROM business_days
         WHERE id = $1 AND tenant_id = $2 AND outlet_id = $3
         LIMIT 1`,
        [body.business_day_id, tenantId, body.outlet_id],
      );
      const bd = bdRes.rows[0] as Record<string, unknown> | undefined;
      if (!bd) {
        await client.query("ROLLBACK");
        return reply.code(404).send({ error: { code: "BUSINESS_DAY_NOT_FOUND", message: "Business day not found." } });
      }

      // Aggregate totals
      const aggRes = await client.query(
        `SELECT
           COALESCE(SUM(total_pkr), 0) AS total_sales,
           COALESCE(SUM(CASE WHEN status = 'refunded' THEN total_pkr ELSE 0 END), 0) AS total_refunds,
           COALESCE(SUM(CASE WHEN status = 'voided' THEN total_pkr ELSE 0 END), 0) AS total_voids,
           COALESCE(SUM(CASE WHEN status = 'cancelled' THEN total_pkr ELSE 0 END), 0) AS total_cancels
         FROM orders
         WHERE tenant_id = $1 AND outlet_id = $2 AND business_day_id = $3`,
        [tenantId, body.outlet_id, body.business_day_id],
      );
      const agg = aggRes.rows[0] as Record<string, unknown>;

      const cashRes = await client.query(
        `SELECT
           COALESCE(SUM(opening_float_pkr), 0) AS opening_float,
           COALESCE(SUM(counted_cash_pkr), 0) AS counted_cash,
           COALESCE(SUM(variance_pkr), 0) AS total_variance
         FROM cash_drawer_sessions
         WHERE tenant_id = $1 AND outlet_id = $2 AND business_day_id = $3`,
        [tenantId, body.outlet_id, body.business_day_id],
      );
      const cash = cashRes.rows[0] as Record<string, unknown>;

      const totalSales = Number(agg.total_sales ?? 0);
      const totalRefunds = Number(agg.total_refunds ?? 0);
      const totalVoids = Number(agg.total_voids ?? 0);
      const totalCancels = Number(agg.total_cancels ?? 0);
      const cashExpected = Number(cash.opening_float ?? 0) + totalSales - totalRefunds;
      const cashActual = Number(cash.counted_cash ?? 0);
      const variance = cashActual - cashExpected;

      const zReportRes = await client.query(
        `INSERT INTO z_reports (
           id, tenant_id, outlet_id, business_day_id, generated_by,
           total_sales, total_refunds, total_voids, total_cancels,
           cash_expected, cash_actual, variance, status, generated_at
         ) VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'generated', now())
         RETURNING *`,
        [
          tenantId, body.outlet_id, body.business_day_id, userId,
          totalSales, totalRefunds, totalVoids, totalCancels,
          cashExpected, cashActual, variance,
        ],
      );
      const zReport = zReportRes.rows[0];

      await auditWrite(client as any, {
        tenant_id: tenantId,
        actor_type: "user",
        actor_id: userId,
        outlet_id: body.outlet_id,
        module: "eod",
        action: "eod:z_report_generated",
        resource_type: "z_report",
        resource_id: String(zReport.id),
        after_state: {
          total_sales: totalSales,
          total_refunds: totalRefunds,
          total_voids: totalVoids,
          total_cancels: totalCancels,
          cash_expected: cashExpected,
          cash_actual: cashActual,
          variance,
        },
      });

      await client.query("COMMIT");
      return reply.code(201).send({ success: true, data: zReport });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  });

  fastify.post("/sign-off", async (request, reply) => {
    const { tenantId, id: userId } = request.authUser;
    const body = EodSignOffSchema.parse(request.body);

    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const zrRes = await client.query(
        `SELECT id, outlet_id, status FROM z_reports
         WHERE id = $1 AND tenant_id = $2
         LIMIT 1`,
        [body.z_report_id, tenantId],
      );
      const zr = zrRes.rows[0] as Record<string, unknown> | undefined;
      if (!zr) {
        await client.query("ROLLBACK");
        return reply.code(404).send({ error: { code: "Z_REPORT_NOT_FOUND", message: "Z-Report not found." } });
      }
      if (zr.status === "signed_off") {
        await client.query("ROLLBACK");
        return reply.code(422).send({ error: { code: "ALREADY_SIGNED_OFF", message: "Z-Report already signed off." } });
      }

      await client.query(
        `UPDATE z_reports
         SET status = 'signed_off', signed_off_by = $1, signed_off_at = now()
         WHERE id = $2 AND tenant_id = $3`,
        [userId, body.z_report_id, tenantId],
      );

      await auditWrite(client as any, {
        tenant_id: tenantId,
        actor_id: userId,
        actor_type: "user",
        outlet_id: String(zr.outlet_id),
        module: "eod",
        action: "eod:z_report_signed_off",
        resource_type: "z_report",
        resource_id: body.z_report_id,
      });

      await client.query("COMMIT");
      return reply.code(200).send({ success: true });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  });

  fastify.post("/reopen", async (request, reply) => {
    const { tenantId, id: userId, roleKeys } = request.authUser;
    const body = EodReopenSchema.parse(request.body);

    // Owner-only
    if (!roleKeys.includes("owner")) {
      return reply.code(403).send({ error: { code: "OWNER_ONLY", message: "Day reopen requires Owner role." } });
    }

    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const bdRes = await client.query(
        `SELECT id, outlet_id, status, closed_at, reopened_at FROM business_days
         WHERE id = $1 AND tenant_id = $2
         LIMIT 1`,
        [body.business_day_id, tenantId],
      );
      const bd = bdRes.rows[0] as Record<string, unknown> | undefined;
      if (!bd) {
        await client.query("ROLLBACK");
        return reply.code(404).send({ error: { code: "BUSINESS_DAY_NOT_FOUND", message: "Business day not found." } });
      }
      if (bd.reopened_at) {
        await client.query("ROLLBACK");
        return reply.code(422).send({ error: { code: "ALREADY_REOPENED", message: "Business day already reopened." } });
      }

      await client.query(
        `UPDATE business_days
         SET status = 'open', reopened_by = $1, reopened_at = now(), reopen_reason = $2, updated_at = now()
         WHERE id = $3 AND tenant_id = $4`,
        [userId, body.reason, body.business_day_id, tenantId],
      );

      await auditWrite(client as any, {
        tenant_id: tenantId,
        actor_id: userId,
        actor_type: "user",
        outlet_id: String(bd.outlet_id),
        module: "eod",
        action: "eod:day_reopened",
        resource_type: "business_day",
        resource_id: body.business_day_id,
        after_state: { reason: body.reason },
      });

      await client.query("COMMIT");
      return reply.code(200).send({ success: true });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  });
};

export default eodRoutes;
