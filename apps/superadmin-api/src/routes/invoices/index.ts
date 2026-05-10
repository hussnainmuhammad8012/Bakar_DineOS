import type { FastifyInstance, FastifyRequest } from 'fastify';
import { getDb, sql } from '@pos/db/client';

export default async function invoicesRoutes(fastify: FastifyInstance) {
  // GET /api/superadmin/v1/invoices
  fastify.get('/', async (request: FastifyRequest, reply) => {
    const { status } = request.query as any;
    const db = getDb();

    const where = status && status !== 'all' ? `WHERE i.status = '${status}'` : '';

    const rows = await db.execute(sql`
      SELECT i.*, c.legal_name AS client_name
      FROM platform_invoices i
      JOIN clients c ON c.id = i.client_id
      ${sql.raw(where)}
      ORDER BY i.due_date DESC
      LIMIT 100
    `);

    return reply.send({ data: rows.rows });
  });

  // PATCH /api/superadmin/v1/invoices/:id/status
  fastify.patch('/:id/status', async (request: FastifyRequest, reply) => {
    const { id } = request.params as any;
    const { status } = request.body as any;
    const db = getDb();
    
    await db.execute(sql`
      UPDATE platform_invoices 
      SET status = ${status}, 
          paid_at = ${status === 'paid' ? sql`now()` : null},
          updated_at = now()
      WHERE id = ${id}
    `);
    
    return reply.send({ success: true });
  });

  // POST /api/superadmin/v1/invoices/:id/remind
  fastify.post('/:id/remind', async (request: FastifyRequest, reply) => {
    const { id } = request.params as any;
    // TODO: Integrate with Postmark/SendGrid
    console.log(`Sending reminder for invoice ${id}`);
    return reply.send({ success: true });
  });
}

