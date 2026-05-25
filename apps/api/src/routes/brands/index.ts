import type { FastifyInstance, FastifyRequest } from 'fastify';
import { withTenant, sql } from '@pos/db/client';
import { CreateBrandSchema, UpdateBrandSchema } from '@pos/validators/api/brands';
import { randomUUID } from 'crypto';
import menuVersionsRoutes from './menu-versions';

export default async function brandsRoutes(fastify: FastifyInstance) {
  // Register menu-versions sub-routes
  await fastify.register(menuVersionsRoutes);

  fastify.get('/', async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser;
    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      const rows = await db.execute(sql`
        SELECT * FROM brands 
        WHERE tenant_id = ${tenantId} AND is_active = true
        ORDER BY name
      `);
      return { data: rows.rows };
    });
  });

  fastify.post('/', async (request: FastifyRequest, reply) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser;
    const body = CreateBrandSchema.parse(request.body);
    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      const id = randomUUID();
      await db.execute(sql`
        INSERT INTO brands (id, tenant_id, name, slug, logo_url, is_active)
        VALUES (${id}, ${tenantId}, ${body.name}, ${body.slug}, ${body.logo_url ?? null}, ${body.is_active})
      `);
      reply.code(201);
      return { id };
    });
  });

  fastify.patch('/:id', async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser;
    const { id } = (request as any).params;
    const body = UpdateBrandSchema.parse(request.body);
    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      const result = await db.execute(sql`
        UPDATE brands SET
          name = COALESCE(${body.name ?? null}, name),
          slug = COALESCE(${body.slug ?? null}, slug),
          logo_url = COALESCE(${body.logo_url ?? null}, logo_url),
          is_active = COALESCE(${body.is_active ?? null}, is_active),
          updated_at = now()
        WHERE id = ${id} AND tenant_id = ${tenantId}
      `);
      if ((result as any).rowCount !== 1) {
        const err = new Error("Not found") as any;
        err.statusCode = 404;
        err.code = "NOT_FOUND";
        throw err;
      }
      return { success: true };
    });
  });
}
