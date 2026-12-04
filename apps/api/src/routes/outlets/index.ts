import type { FastifyInstance, FastifyRequest } from "fastify";
import { withTenant, sql } from "@pos/db/client";
import {
  CreateOutletSchema,
  UpdateOutletSchema,
} from "@pos/validators/api/outlets";
import { randomUUID } from "crypto";
import outletMenuVersionsRoutes from "./menu-versions";

export default async function outletsRoutes(fastify: FastifyInstance) {
  // Register menu-versions sub-routes
  await fastify.register(outletMenuVersionsRoutes, { prefix: "" });
  fastify.get("/", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        const rows = await db.execute(sql`
        SELECT * FROM outlets
        WHERE tenant_id = ${tenantId} AND status != 'closed'
        ORDER BY name
      `);
        return { data: rows.rows };
      },
    );
  });

  fastify.post("/", async (request: FastifyRequest, reply) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const body = CreateOutletSchema.parse(request.body);
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        const id = randomUUID();
        await db.execute(sql`
        INSERT INTO outlets (id, tenant_id, brand_id, name, code, address_line1, address_line2, city, province, postal_code, phone, kitchen_routing)
        VALUES (${id}, ${tenantId}, ${body.brand_id}, ${body.name}, ${body.code}, ${body.address_line1}, ${body.address_line2 ?? null}, ${body.city}, ${body.province}, ${body.postal_code ?? null}, ${body.phone ?? null}, ${body.kitchen_routing})
      `);
        reply.code(201);
        return { id };
      },
    );
  });

  // B-007: PATCH includes AND tenant_id and verifies rowCount === 1.
  fastify.patch("/:id", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params;
    const body = UpdateOutletSchema.parse(request.body);
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        const result = await db.execute(sql`
        UPDATE outlets SET
          name = COALESCE(${body.name ?? null}, name),
          code = COALESCE(${body.code ?? null}, code),
          address_line1 = COALESCE(${body.address_line1 ?? null}, address_line1),
          address_line2 = COALESCE(${body.address_line2 ?? null}, address_line2),
          city = COALESCE(${body.city ?? null}, city),
          province = COALESCE(${body.province ?? null}, province),
          postal_code = COALESCE(${body.postal_code ?? null}, postal_code),
          phone = COALESCE(${body.phone ?? null}, phone),
          kitchen_routing = COALESCE(${body.kitchen_routing ?? null}, kitchen_routing),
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
      },
    );
  });

  // B-007: DELETE includes AND tenant_id and verifies rowCount === 1.
  fastify.delete("/:id", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params;
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        const result = await db.execute(sql`
        UPDATE outlets SET status = 'closed', updated_at = now()
        WHERE id = ${id} AND tenant_id = ${tenantId}
      `);
        if ((result as any).rowCount !== 1) {
          const err = new Error("Not found") as any;
          err.statusCode = 404;
          err.code = "NOT_FOUND";
          throw err;
        }
        return { success: true };
      },
    );
  });

  fastify.get("/status", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const canViewOrderCounts = roleKeys.some((role) =>
      ["owner", "admin", "outlet_manager", "manager", "accountant", "auditor"].includes(role),
    );

    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        const result = await db.execute(sql`
          SELECT
            o.id,
            o.name,
            COALESCE(
              EXTRACT(EPOCH FROM (
                SELECT MAX(d.last_seen_at)
                FROM devices d
                WHERE d.outlet_id = o.id
              )),
              0
            ) * 1000 as "lastHeartbeat",
            ${canViewOrderCounts
              ? sql`(SELECT COUNT(*) FROM orders ord WHERE ord.outlet_id = o.id AND ord.status = 'open')`
              : sql`0`} as "activeOrders"
          FROM outlets o
          WHERE o.tenant_id = ${tenantId} AND o.status != 'closed'
        `);

        const now = Date.now();
        const data = (result.rows as any[]).map((row: any) => ({
          id: row.id,
          name: row.name,
          ...(canViewOrderCounts ? { active_orders: Number(row.activeOrders) } : {}),
          is_online: now - Number(row.lastHeartbeat) < 300000,
          last_heartbeat: Number(row.lastHeartbeat),
        }));

        return { outlets: data };
      },
    );
  });
}
