import type { FastifyInstance, FastifyRequest } from 'fastify';
import { getDb, sql } from '@pos/db/client';

export default async function notificationRoutes(fastify: FastifyInstance) {
  // GET /api/superadmin/v1/notifications
  fastify.get('/', async (request: FastifyRequest, reply) => {
    const db = getDb();
    
    // Fetch notifications where recipientRoleKey is 'superadmin' 
    // or specific notifications for this admin user id if sub is user_id
    const rows = await db.execute(sql`
      SELECT * FROM notifications
      WHERE (recipient_role_key = 'superadmin' OR recipient_user_id IS NULL)
        AND archived_at IS NULL
      ORDER BY created_at DESC
      LIMIT 50
    `);

    return reply.send({ data: rows.rows });
  });

  // PATCH /api/superadmin/v1/notifications/:id/read
  fastify.patch('/:id/read', async (request: FastifyRequest, reply) => {
    const { id } = request.params as any;
    const db = getDb();

    await db.execute(sql`
      UPDATE notifications
      SET read_at = now()
      WHERE id = ${id}
    `);

    return reply.send({ success: true });
  });

  // POST /api/superadmin/v1/notifications/read-all
  fastify.post('/read-all', async (_request, reply) => {
    const db = getDb();
    await db.execute(sql`
      UPDATE notifications
      SET read_at = now()
      WHERE (recipient_role_key = 'superadmin' OR recipient_user_id IS NULL)
        AND read_at IS NULL
    `);
    return reply.send({ success: true });
  });
}
