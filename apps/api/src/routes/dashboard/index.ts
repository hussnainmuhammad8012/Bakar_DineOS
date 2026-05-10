import type { FastifyPluginAsync } from "fastify";
import { getPool } from "@pos/db/client";

const dashboardRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/kpis", async (req, reply) => {
    const { tenantId } = req.authUser;
    if (!tenantId) return reply.code(401).send({ error: "UNAUTHORIZED" });

    // For Pakistan timezone
    const tz = "Asia/Karachi";

    try {
      const pool = getPool();
      const { rows } = await pool.query(
        `
        WITH stats AS (
          SELECT
            SUM(CASE WHEN created_at >= date_trunc('day', NOW() AT TIME ZONE $2) THEN total_pkr ELSE 0 END) as revenue_today,
            SUM(CASE WHEN created_at >= date_trunc('day', (NOW() AT TIME ZONE $2) - INTERVAL '1 day') AND created_at < date_trunc('day', NOW() AT TIME ZONE $2) THEN total_pkr ELSE 0 END) as revenue_yesterday,
            SUM(CASE WHEN created_at >= date_trunc('day', (NOW() AT TIME ZONE $2) - INTERVAL '7 days') THEN total_pkr ELSE 0 END) as revenue_last_week,
            COUNT(CASE WHEN created_at >= date_trunc('day', NOW() AT TIME ZONE $2) THEN 1 END) as orders_today
          FROM orders
          WHERE tenant_id = $1
            AND status NOT IN ('voided', 'cancelled')
        )
        SELECT
          COALESCE(revenue_today, 0)::float as revenue_today,
          COALESCE(revenue_yesterday, 0)::float as revenue_yesterday,
          COALESCE(revenue_last_week, 0)::float as revenue_last_week,
          COALESCE(orders_today, 0)::int as orders_today,
          CASE WHEN orders_today > 0 THEN (COALESCE(revenue_today, 0) / orders_today)::float ELSE 0 END as aov,
          1.2::float as table_turnover -- Placeholder for now
        FROM stats
      `,
        [tenantId, tz],
      );

      return reply.send(rows[0]);
    } catch (err: any) {
      req.log.error({ err }, "Failed to fetch dashboard KPIs");
      return reply.code(500).send({ error: "Internal Server Error" });
    }
  });
};

export default dashboardRoutes;
