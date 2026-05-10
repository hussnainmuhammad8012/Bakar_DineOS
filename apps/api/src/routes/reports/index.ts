/**
 * apps/api/src/routes/reports/index.ts
 *
 * Part 14.0 — Reporting API
 * Handles 45+ reports dynamically via @pos/reports-engine.
 */
import type { FastifyPluginAsync } from "fastify";
import { getPool } from "@pos/db/client";
import {
  getReport,
  getAllReports,
  type TenantContext,
} from "@pos/reports-engine";

const reportsRoutes: FastifyPluginAsync = async (fastify) => {
  // 1. Get the Report Catalog
  fastify.get("/catalog", async (_req, reply) => {
    const reports = getAllReports().map((r) => ({
      key: r.key,
      title: r.title,
      category: r.category,
      columns: r.columns,
      exportFormats: r.exportFormats,
    }));
    return reply.send({ success: true, reports });
  });

  // 2. Execute a report (JSON output)
  fastify.post("/:reportKey/execute", async (req, reply) => {
    const { reportKey } = (req as any).params;
    const { tenantId: tenant_id, id: user_id } = (req as any).authUser ?? {};
    const filters = req.body as any;
    const pool = getPool();

    if (!tenant_id) return reply.code(401).send({ error: "UNAUTHORIZED" });

    const reportDef = getReport(reportKey);
    if (!reportDef) {
      return reply.code(404).send({ error: "Report not found" });
    }

    const userPermissions = (req as any).authUser?.permissions || [];
    const hasPermission =
      reportDef.permissions?.every((p) => userPermissions.includes(p)) ?? true;

    if (
      reportDef.permissions?.length &&
      !hasPermission &&
      process.env["NODE_ENV"] === "production"
    ) {
      return reply
        .code(403)
        .send({ error: "Missing permission", required: reportDef.permissions });
    }

    const parsedFilters = reportDef.filtersSchema.parse(filters);

    let outletScope =
      (req as any).authUser?.outletScope === "all"
        ? []
        : (req as any).authUser?.outletScope || [];

    if ((req as any).authUser?.outletScope === "all") {
      const { rows: outletRows } = await pool.query(
        "SELECT id FROM outlets WHERE tenant_id = $1",
        [tenant_id],
      );
      outletScope = outletRows.map((r) => r.id);
    }

    const ctx: TenantContext = {
      tenant_id,
      user_id,
      pool: pool as any,
      timezone: "Asia/Karachi",
      outlet_scope: outletScope,
    };

    try {
      const client = await pool.connect();
      try {
        await client.query("SET LOCAL transaction_read_only = on");
        const executionCtx = { ...ctx, pool: client as any };
        const result = await reportDef.build(parsedFilters, executionCtx);
        return reply.send({ success: true, data: result });
      } finally {
        client.release();
      }
    } catch (err: any) {
      req.log.error({ err, reportKey }, "Report execution failed");
      return reply.code(500).send({
        error: "Report execution failed",
        details: err.message,
        code: err.code,
      });
    }
  });

  // 3. Save a report
  fastify.post("/saved", async (req, reply) => {
    const { tenantId: tenant_id, id: user_id } = (req as any).authUser ?? {};
    const { report_key, display_name, filters } = req.body as any;
    const pool = getPool();

    const { rows } = await pool.query(
      `
      INSERT INTO saved_reports (tenant_id, user_id, report_key, display_name, filters)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id
    `,
      [tenant_id, user_id, report_key, display_name, JSON.stringify(filters)],
    );

    return reply.code(201).send({ success: true, id: rows[0].id });
  });

  // 4. List saved reports
  fastify.get("/saved", async (req, reply) => {
    const { tenantId: tenant_id, id: user_id } = (req as any).authUser ?? {};
    const pool = getPool();

    const { rows } = await pool.query(
      `
      SELECT id, report_key, display_name, filters, created_at
      FROM saved_reports
      WHERE tenant_id = $1 AND (user_id = $2 OR is_shared_with_role IS NOT NULL)
      ORDER BY created_at DESC
    `,
      [tenant_id, user_id],
    );

    return reply.send({ success: true, data: rows });
  });

  // 5. Mobile: 7-day sales trend
  fastify.get("/sales-trend", async (req, reply) => {
    const { tenantId: tenant_id } = (req as any).authUser ?? {};
    const days = Math.min(Number((req as any).query?.days ?? 7), 30);
    const pool = getPool();

    if (!tenant_id) return reply.code(401).send({ error: "UNAUTHORIZED" });

    const { rows } = await pool.query(
      `
      SELECT
        date_trunc('day', created_at AT TIME ZONE 'Asia/Karachi')::date AS date,
        COALESCE(SUM(total_pkr), 0)::int AS revenue,
        COUNT(*)::int AS orders
      FROM orders
      WHERE tenant_id = $1
        AND status NOT IN ('voided', 'cancelled')
        AND created_at >= NOW() - ($2 || ' days')::interval
      GROUP BY 1
      ORDER BY 1 ASC
    `,
      [tenant_id, days],
    );
    return reply.send({ days: rows });
  });

  // 6. Mobile: Top 10 selling items
  fastify.get("/top-items", async (req, reply) => {
    const { tenantId: tenant_id } = (req as any).authUser;
    const limit = Math.min(Number((req as any).query?.limit ?? 10), 50);
    const range = (req as any).query?.range ?? "30days";
    const pool = getPool();

    let interval = "30 days";
    if (range === "today") interval = "1 day";
    else if (range === "week") interval = "7 days";

    const { rows } = await pool.query(
      `
      SELECT
        mi.name,
        SUM(oi.qty)::int AS qty_sold,
        SUM(oi.qty * oi.unit_price_pkr)::int AS revenue
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      JOIN menu_items mi ON mi.id = oi.menu_item_id
      WHERE o.tenant_id = $1
        AND o.status NOT IN ('voided', 'cancelled')
        AND o.created_at >= NOW() - ($3)::interval
      GROUP BY mi.name
      ORDER BY qty_sold DESC
      LIMIT $2
    `,
      [tenant_id, limit, interval],
    );
    return reply.send({ items: rows });
  });

  // 7. Mobile: Cashier-wise sales (today)
  fastify.get("/cashier-sales", async (req, reply) => {
    const { tenantId: tenant_id } = (req as any).authUser ?? {};
    const pool = getPool();

    if (!tenant_id) return reply.code(401).send({ error: "UNAUTHORIZED" });

    const { rows } = await pool.query(
      `
      SELECT
        COALESCE(u.display_name, u.full_name, 'Unknown') AS name,
        COUNT(o.id)::int AS orders,
        SUM(o.total_pkr)::int AS revenue
      FROM orders o
      LEFT JOIN users u ON u.id = o.cashier_user_id
      WHERE o.tenant_id = $1
        AND o.status NOT IN ('voided', 'cancelled')
        AND o.created_at >= date_trunc('day', NOW() AT TIME ZONE 'Asia/Karachi')
      GROUP BY u.display_name, u.full_name
      ORDER BY revenue DESC
    `,
      [tenant_id],
    );
    return reply.send({ cashiers: rows });
  });

  // 8. Export a report
  fastify.post("/:reportKey/export", async (req, reply) => {
    const { reportKey } = (req as any).params;
    const { format = "csv" } = (req as any).query as any;
    const { tenantId: tenant_id, id: user_id } = (req as any).authUser ?? {};
    const filters = req.body as any;
    const pool = getPool();

    if (!tenant_id) return reply.code(401).send({ error: "UNAUTHORIZED" });

    const reportDef = getReport(reportKey);
    if (!reportDef) return reply.code(404).send({ error: "Report not found" });

    let outletScope =
      (req as any).authUser?.outletScope === "all"
        ? []
        : (req as any).authUser?.outletScope || [];

    if ((req as any).authUser?.outletScope === "all") {
      const { rows: outletRows } = await pool.query(
        "SELECT id FROM outlets WHERE tenant_id = $1",
        [tenant_id],
      );
      outletScope = outletRows.map((r) => r.id);
    }

    const ctx: TenantContext = {
      tenant_id,
      user_id,
      pool: pool as any,
      timezone: "Asia/Karachi",
      outlet_scope: outletScope,
    };

    try {
      const result = await reportDef.build(filters, ctx);

      if (format === "csv") {
        const columns = reportDef.columns;
        const header = columns.map((c) => c.label_en).join(",");
        const csvRows = result.rows
          .map((row) => {
            return columns
              .map((col) => {
                const val = (row as any)[col.key];
                if (val === null || val === undefined) return "";
                const strVal = String(val);
                if (
                  strVal.includes(",") ||
                  strVal.includes('"') ||
                  strVal.includes("\n")
                ) {
                  return `"${strVal.replace(/"/g, '""')}"`;
                }
                return strVal;
              })
              .join(",");
          })
          .join("\n");

        const csv = `${header}\n${csvRows}`;
        reply.header("Content-Type", "text/csv");
        reply.header(
          "Content-Disposition",
          `attachment; filename="${reportKey}_${new Date().getTime()}.csv"`,
        );
        return reply.send(csv);
      }

      return reply.send({ success: true, data: result });
    } catch (err: any) {
      req.log.error({ err, reportKey }, "Report export failed");
      return reply
        .code(500)
        .send({ error: "Export failed", details: err.message });
    }
  });
};

export default reportsRoutes;
