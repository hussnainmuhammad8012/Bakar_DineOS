import type { FastifyInstance, FastifyRequest } from 'fastify';
import { getDb, sql } from '@pos/db/client';

export default async function ticketsRoutes(fastify: FastifyInstance) {
  // GET /api/superadmin/v1/tickets
  fastify.get('/', async (request: FastifyRequest, reply) => {
    const { status } = request.query as any;
    const db = getDb();

    const where = status && status !== 'all' 
      ? sql`WHERE t.status = ${status}` 
      : sql``;

    const rows = await db.execute(sql`
      SELECT t.*, c.legal_name AS client_name
      FROM support_tickets t
      JOIN clients c ON c.id = t.client_id
      ${where}
      ORDER BY 
        CASE t.priority
          WHEN 'urgent' THEN 1
          WHEN 'high' THEN 2
          WHEN 'normal' THEN 3
          WHEN 'low' THEN 4
        END,
        t.created_at DESC
    `);

    return reply.send({ data: rows.rows });
  });

  // GET /api/superadmin/v1/tickets/:id
  fastify.get('/:id', async (request: FastifyRequest, reply) => {
    const { id } = request.params as any;
    const db = getDb();

    const [ticket, msgs] = await Promise.all([
      db.execute(sql`
        SELECT t.*, c.legal_name AS client_name 
        FROM support_tickets t
        JOIN clients c ON c.id = t.client_id
        WHERE t.id = ${id}
      `),
      db.execute(sql`
        SELECT * FROM support_ticket_messages
        WHERE ticket_id = ${id}
        ORDER BY created_at ASC
      `)
    ]);

    if (!ticket.rows.length) return reply.code(404).send({ error: 'Not found' });

    return reply.send({ ticket: ticket.rows[0], messages: msgs.rows });
  });

  // PATCH /api/superadmin/v1/tickets/:id/status
  fastify.patch('/:id/status', async (request: FastifyRequest, reply) => {
    const { id } = request.params as any;
    const { status } = request.body as any;
    const db = getDb();
    
    await db.execute(sql`
      UPDATE support_tickets 
      SET status = ${status}, updated_at = now()
      WHERE id = ${id}
    `);
    
    return reply.send({ success: true });
  });

  // PATCH /api/superadmin/v1/tickets/:id/assign
  fastify.patch('/:id/assign', async (request: FastifyRequest, reply) => {
    const { id } = request.params as any;
    const { adminId } = request.body as any;
    const db = getDb();

    await db.execute(sql`
      UPDATE support_tickets 
      SET assigned_to_superadmin_id = ${adminId}, updated_at = now()
      WHERE id = ${id}
    `);

    return reply.send({ success: true });
  });

  // POST /api/superadmin/v1/tickets/:id/messages
  fastify.post('/:id/messages', async (request: FastifyRequest, reply) => {
    const { id } = request.params as any;
    const { body, isInternal } = request.body as any;
    const db = getDb();

    await db.execute(sql`
      INSERT INTO support_ticket_messages (ticket_id, author_type, body, is_internal)
      VALUES (${id}, 'superadmin', ${body}, ${isInternal || false})
    `);

    // Update ticket status if it was open
    await db.execute(sql`
      UPDATE support_tickets 
      SET status = 'pending_client', updated_at = now()
      WHERE id = ${id} AND status = 'open'
    `);

    return reply.code(201).send({ success: true });
  });
}

