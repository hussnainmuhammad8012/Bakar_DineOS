import type { FastifyInstance, FastifyRequest } from 'fastify';
import { getDb, sql } from '@pos/db/client';

export default async function fleetRoutes(fastify: FastifyInstance) {
  // GET /api/superadmin/v1/fleet
  fastify.get('/', async (request: FastifyRequest, reply) => {
    const { status } = request.query as any;
    const db = getDb();

    let whereClause = sql``;
    if (status === 'online') {
      whereClause = sql`WHERE bs.is_online = true`;
    } else if (status === 'offline') {
      whereClause = sql`WHERE bs.is_online = false`;
    }

    const rows = await db.execute(sql`
      SELECT 
        bs.*,
        o.name AS outlet_name,
        o.city,
        c.legal_name AS client_name
      FROM branch_online_status bs
      JOIN outlets o ON o.id = bs.outlet_id
      JOIN clients c ON c.id = bs.client_id
      ${whereClause}
      ORDER BY bs.is_online ASC, bs.last_heartbeat_at DESC NULLS LAST
    `);

    return reply.send({ data: rows.rows });
  });
}
