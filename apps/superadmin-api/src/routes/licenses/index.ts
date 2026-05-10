import type { FastifyInstance, FastifyRequest } from 'fastify';
import { getDb, sql } from '@pos/db/client';
import { randomBytes } from 'crypto';

export default async function licenseRoutes(fastify: FastifyInstance) {
  // GET /api/superadmin/v1/licenses?clientId=&outletId=&status=
  fastify.get('/', async (request: FastifyRequest, reply) => {
    const { clientId, outletId, status } = request.query as any;
    const db = getDb();

    const conditions: string[] = [];
    if (clientId) conditions.push(`lk.tenant_id = '${clientId}'`);
    if (outletId) conditions.push(`lk.outlet_id = '${outletId}'`);
    if (status) conditions.push(`lk.status = '${status}'`);
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const rows = await db.execute(sql`
      SELECT lk.*, c.legal_name AS client_name, o.name AS outlet_name
      FROM license_keys lk
      LEFT JOIN clients c ON c.id = lk.tenant_id
      LEFT JOIN outlets o ON o.id = lk.outlet_id
      ${sql.raw(where)}
      ORDER BY lk.issued_at DESC
      LIMIT 50
    `);

    return reply.send({ data: rows.rows });
  });

  // POST /api/superadmin/v1/licenses/generate — bulk generate
  fastify.post('/generate', async (request: FastifyRequest, reply) => {
    const { clientId, outletId, count = 1, label } = request.body as any;
    const db = getDb();
    const generated: string[] = [];

    for (let i = 0; i < Math.min(count, 20); i++) {
      const key = `LIC-${randomBytes(4).toString('hex').toUpperCase()}-${randomBytes(4).toString('hex').toUpperCase()}-${randomBytes(4).toString('hex').toUpperCase()}`;
      const sig = randomBytes(16).toString('hex');

      await db.execute(sql`
        INSERT INTO license_keys (tenant_id, outlet_id, key_value, key_signature, issued_to_device_label, status)
        VALUES (${clientId}, ${outletId}, ${key}, ${sig}, ${label ?? null}, 'issued')
      `);
      generated.push(key);
    }

    return reply.code(201).send({ generated });
  });

  // PATCH /api/superadmin/v1/licenses/:id/revoke
  fastify.patch('/:id/revoke', async (request: FastifyRequest, reply) => {
    const { id } = request.params as any;
    const { reason } = request.body as any;
    const db = getDb();

    await db.execute(sql`
      UPDATE license_keys
      SET status = 'revoked', revoked_at = now(), revoked_reason = ${reason ?? 'Revoked by superadmin'}
      WHERE id = ${id}
    `);

    return reply.send({ success: true });
  });
}
