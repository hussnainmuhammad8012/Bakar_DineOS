import type { FastifyInstance, FastifyRequest } from 'fastify';
import { withTenant, sql } from '@pos/db/client';
import { CreateRegisterSchema, UpdateRegisterSchema } from '@pos/validators/api/registers';
import { randomUUID } from 'crypto';

export default async function registersRoutes(fastify: FastifyInstance) {
  fastify.get('/', async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser;
    const { outlet_id } = (request as any).query;
    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      const rows = await db.execute(sql`
        SELECT * FROM registers 
        WHERE 1=1
        ${outlet_id ? sql`AND outlet_id = ${outlet_id}` : sql``}
        ORDER BY name
      `);
      return { data: rows.rows };
    });
  });

  fastify.post('/', async (request: FastifyRequest, reply) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser;
    const body = CreateRegisterSchema.parse(request.body);
    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      const id = randomUUID();
      await db.execute(sql`
        INSERT INTO registers (id, tenant_id, outlet_id, name, starting_bill_number)
        VALUES (${id}, ${tenantId}, ${body.outlet_id}, ${body.name}, ${body.starting_bill_number})
      `);
      reply.code(201);
      return { id };
    });
  });

  fastify.patch('/:id', async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser;
    const { id } = (request as any).params;
    const body = UpdateRegisterSchema.parse(request.body);
    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      await db.execute(sql`
        UPDATE registers SET
          name = COALESCE(${body.name ?? null}, name),
          starting_bill_number = COALESCE(${body.starting_bill_number ?? null}, starting_bill_number),
          updated_at = now()
        WHERE id = ${id}
      `);
      return { success: true };
    });
  });
}
