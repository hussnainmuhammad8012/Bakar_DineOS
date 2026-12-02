import type { FastifyPluginAsync } from "fastify";
import { getPool } from "@pos/db/client";

const dashboardRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/kpis", async (req, reply) => {
    const { tenantId, outletScope, roleKeys } = req.authUser;
    if (!tenantId) return reply.code(401).send({ error: "UNAUTHORIZED" });
    const financialRoles = new Set([
      "owner", "admin", "brand_hq", "brand_manager",
      "outlet_manager", "manager", "accountant", "auditor",
    ]);
    if (!roleKeys.some((role) => financialRoles.has(role))) {
      return reply.code(403).send({ error: "FORBIDDEN" });
    }

    // A tenant-wide dashboard is only valid for users whose token explicitly
    // grants all outlets. Scoped users must never receive tenant-wide totals.
    const outletIds = outletScope === "all" ? null : outletScope;
    const tz = "Asia/Karachi";

    try {
      const pool = getPool();
      const { rows } = await pool.query(
        `
        WITH stats AS (
          SELECT
            SUM(CASE WHEN (created_at AT TIME ZONE $2) >= date_trunc('day', NOW() AT TIME ZONE $2) THEN paid_pkr ELSE 0 END) as revenue_today,
            SUM(CASE WHEN (created_at AT TIME ZONE $2) >= date_trunc('day', (NOW() AT TIME ZONE $2) - INTERVAL '1 day') AND (created_at AT TIME ZONE $2) < date_trunc('day', NOW() AT TIME ZONE $2) THEN paid_pkr ELSE 0 END) as revenue_yesterday,
            SUM(CASE WHEN (created_at AT TIME ZONE $2) >= date_trunc('day', (NOW() AT TIME ZONE $2) - INTERVAL '7 days') THEN paid_pkr ELSE 0 END) as revenue_last_week,
            COUNT(CASE WHEN (created_at AT TIME ZONE $2) >= date_trunc('day', NOW() AT TIME ZONE $2) THEN 1 END) as orders_today,
            COUNT(CASE WHEN (created_at AT TIME ZONE $2) >= date_trunc('day', NOW() AT TIME ZONE $2) AND paid_pkr > 0 THEN 1 END) as paid_orders_today
          FROM orders
          WHERE tenant_id = $1
            AND status NOT IN ('voided', 'cancelled', 'refunded')
            AND ($3::uuid[] IS NULL OR outlet_id = ANY($3::uuid[]))
        )
        SELECT
          COALESCE(revenue_today, 0)::float as revenue_today,
          COALESCE(revenue_yesterday, 0)::float as revenue_yesterday,
          COALESCE(revenue_last_week, 0)::float as revenue_last_week,
          COALESCE(orders_today, 0)::int as orders_today,
          CASE WHEN paid_orders_today > 0 THEN (COALESCE(revenue_today, 0) / paid_orders_today)::float ELSE 0 END as aov,
          1.2::float as table_turnover -- Placeholder until table-session analytics are connected.
        FROM stats
        `,
        [tenantId, tz, outletIds],
      );

      return reply.send(rows[0]);
    } catch (err: unknown) {
      req.log.error({ err }, "Failed to fetch dashboard KPIs");
      return reply.code(500).send({ error: "Internal Server Error" });
    }
  });
};

export default dashboardRoutes;
