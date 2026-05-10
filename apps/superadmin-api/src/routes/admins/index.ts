import type { FastifyInstance, FastifyRequest } from 'fastify';
import { getDb, sql } from '@pos/db/client';
import bcrypt from 'bcrypt';

export default async function adminRoutes(fastify: FastifyInstance) {
  // GET /api/superadmin/v1/admins
  fastify.get('/', async (_request, reply) => {
    const db = getDb();
    const rows = await db.execute(sql`
      SELECT id, email, full_name, role FROM superadmin_users
      WHERE is_active = true
    `);
    return reply.send({ data: rows.rows });
  });

  // PATCH /api/superadmin/v1/admins/me
  fastify.patch('/me', async (request: FastifyRequest, reply) => {
    const { email, fullName, password } = request.body as any;
    const adminId = request.authUser.id; 
    
    if (!adminId) return reply.status(401).send({ error: 'Unauthorized' });

    const db = getDb();
    
    let query;
    if (password) {
      const hash = await bcrypt.hash(password, 10);
      query = sql`
        UPDATE superadmin_users
        SET email = ${email}, full_name = ${fullName}, password_hash = ${hash}
        WHERE id = ${adminId}
      `;
    } else {
      query = sql`
        UPDATE superadmin_users
        SET email = ${email}, full_name = ${fullName}
        WHERE id = ${adminId}
      `;
    }

    await db.execute(query);
    return reply.send({ success: true });
  });
}
