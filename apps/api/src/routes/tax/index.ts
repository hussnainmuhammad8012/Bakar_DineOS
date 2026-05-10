import type { FastifyInstance, FastifyRequest } from 'fastify';
import { withTenant, sql } from '@pos/db/client';
import { CreateTaxProfileSchema, UpdateTaxProfileSchema } from '@pos/validators/api/tax';
import { randomUUID } from 'crypto';

export default async function taxRoutes(fastify: FastifyInstance) {
  fastify.get('/', async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser;
    const { outlet_id } = (request as any).query;
    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      const rows = await db.execute(sql`
        SELECT * FROM outlet_tax_profiles 
        WHERE 1=1
        ${outlet_id ? sql`AND outlet_id = ${outlet_id}` : sql``}
        ORDER BY name
      `);
      return { data: rows.rows };
    });
  });

  fastify.post('/', async (request: FastifyRequest, reply) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser;
    const body = CreateTaxProfileSchema.parse(request.body);
    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      const id = randomUUID();
      await db.execute(sql`
        INSERT INTO outlet_tax_profiles (id, tenant_id, outlet_id, name, gst_pct, service_charge_pct, applies_to_order_types, is_default)
        VALUES (${id}, ${tenantId}, ${body.outlet_id}, ${body.name}, ${body.gst_pct}, ${body.service_charge_pct}, ${body.applies_to_order_types}, ${body.is_default})
      `);
      reply.code(201);
      return { id };
    });
  });

  fastify.patch('/:id', async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser;
    const { id } = (request as any).params;
    const body = UpdateTaxProfileSchema.parse(request.body);
    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      await db.execute(sql`
        UPDATE outlet_tax_profiles SET
          name = COALESCE(${body.name ?? null}, name),
          gst_pct = COALESCE(${body.gst_pct ?? null}, gst_pct),
          service_charge_pct = COALESCE(${body.service_charge_pct ?? null}, service_charge_pct),
          applies_to_order_types = COALESCE(${body.applies_to_order_types ?? null}::text[], applies_to_order_types),
          is_default = COALESCE(${body.is_default ?? null}, is_default),
          updated_at = now()
        WHERE id = ${id}
      `);
      return { success: true };
    });
  });
}
