import type { FastifyPluginAsync } from "fastify";
import { getPool } from "@pos/db/client";

const ridersRoutes: FastifyPluginAsync = async (fastify) => {
  // List riders
  fastify.get("/", async (request) => {
    const { tenantId } = request.authUser;
    const pool = getPool();
    const { rows } = await pool.query(
      `SELECT id, display_name, phone, vehicle_plate, is_active, is_blocked, block_reason, created_at
       FROM riders
       WHERE tenant_id = $1
       ORDER BY display_name`,
      [tenantId],
    );
    return { data: rows };
  });

  // Rider performance analytics
  fastify.get("/performance", async (request) => {
    const { tenantId } = request.authUser;
    const { from, to, rider_id } = request.query as Record<string, string>;
    const pool = getPool();

    // Aggregate delivery stats per rider
    let sql = `
      SELECT
        r.id as rider_id,
        r.display_name,
        COUNT(do.id) FILTER (WHERE do.status = 'delivered') as delivered_count,
        COUNT(do.id) FILTER (WHERE do.status = 'cancelled') as cancelled_count,
        COUNT(do.id) as total_assigned,
        COALESCE(AVG(EXTRACT(EPOCH FROM (do.delivered_at - do.assigned_at)) / 60), 0)::numeric(10,1) as avg_delivery_minutes,
        COALESCE(SUM(do.fee_pkr), 0) as total_fees,
        COALESCE(SUM(do.cod_pkr), 0) as total_cod_collected
      FROM riders r
      LEFT JOIN delivery_orders do ON do.rider_id = r.id
        AND do.tenant_id = r.tenant_id
        AND ($2::timestamp IS NULL OR do.created_at >= $2)
        AND ($3::timestamp IS NULL OR do.created_at <= $3)
      WHERE r.tenant_id = $1
    `;
    const params: any[] = [tenantId, from ?? null, to ?? null];

    if (rider_id) {
      sql += ` AND r.id = $4`;
      params.push(rider_id);
    }
    sql += ` GROUP BY r.id, r.display_name ORDER BY delivered_count DESC`;

    const { rows } = await pool.query(sql, params);
    return { data: rows };
  });

  // Toggle rider block status
  fastify.patch("/:id/block", async (request, reply) => {
    const { tenantId } = request.authUser;
    const { id } = request.params as { id: string };
    const { is_blocked, reason } = request.body as { is_blocked: boolean; reason?: string };
    const pool = getPool();

    const { rowCount } = await pool.query(
      `UPDATE riders SET is_blocked = $1, block_reason = $2, updated_at = now()
       WHERE id = $3 AND tenant_id = $4`,
      [is_blocked, reason ?? null, id, tenantId],
    );
    if (rowCount === 0) return reply.code(404).send({ error: "Rider not found" });
    return { success: true };
  });
};

export default ridersRoutes;
