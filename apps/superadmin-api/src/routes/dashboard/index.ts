import type { FastifyInstance } from 'fastify';
import { getDb, sql } from '@pos/db/client';

export default async function dashboardRoutes(fastify: FastifyInstance) {
  // GET /api/superadmin/v1/dashboard/stats
  fastify.get('/stats', async (_request, reply) => {
    const db = getDb();

    const [clientStats, totalOrders, recentAudit, syncHealth] = await Promise.all([
      db.execute(sql`
        SELECT
          COUNT(*) FILTER (WHERE c.status != 'cancelled') AS total_clients,
          COUNT(*) FILTER (WHERE c.status = 'active') AS active_clients,
          COUNT(*) FILTER (WHERE c.subscription_status = 'trial') AS trial_clients,
          COUNT(*) FILTER (WHERE c.status = 'suspended') AS suspended_clients,
          COUNT(*) FILTER (WHERE c.created_at >= now() - interval '30 days') AS new_this_month,
          COALESCE(SUM(sp.base_price_pkr) FILTER (WHERE c.status = 'active'), 0) AS mrr
        FROM clients c
        LEFT JOIN subscription_plans sp ON sp.id = c.subscription_plan_id
      `),
      db.execute(sql`
        SELECT COUNT(*) AS total_orders FROM orders
      `),
      db.execute(sql`
        SELECT id, actor_type, actor_id, module, action, description, occurred_at
        FROM platform_audit_logs
        ORDER BY occurred_at DESC
        LIMIT 10
      `),
      db.execute(sql`
        SELECT 
          COUNT(*) AS total_branches,
          COUNT(*) FILTER (WHERE is_online = true) AS online_branches,
          COUNT(*) FILTER (WHERE is_online = false AND consecutive_offline_minutes > 30) AS critical_offline
        FROM branch_online_status
      `),
    ]);

    const stats = (clientStats.rows[0] as any) ?? {};
    const orders = (totalOrders.rows[0] as any) ?? {};
    const health = (syncHealth.rows[0] as any) ?? {};

    return reply.send({
      totalClients: Number(stats.total_clients ?? 0),
      activeClients: Number(stats.active_clients ?? 0),
      trialClients: Number(stats.trial_clients ?? 0),
      suspendedClients: Number(stats.suspended_clients ?? 0),
      newThisMonth: Number(stats.new_this_month ?? 0),
      mrr: Number(stats.mrr ?? 0),
      arr: Number(stats.mrr ?? 0) * 12,
      totalOrders: Number(orders.total_orders ?? 0),
      totalBranches: Number(health.total_branches ?? 0),
      onlineBranches: Number(health.online_branches ?? 0),
      criticalOffline: Number(health.critical_offline ?? 0),
      recentActivity: recentAudit.rows,
    });
  });
}
