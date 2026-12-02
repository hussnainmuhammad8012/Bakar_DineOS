/**
 * Menu API (Part 6.4)
 * Full CRUD for departments, categories, items, variants, modifiers, combos.
 * Includes availability toggle and platform pricing.
 */
import type { FastifyInstance, FastifyRequest } from "fastify";
import { withTenant, sql } from "@pos/db/client";
import {
  CreateMenuItemSchema,
  UpdateMenuItemSchema,
  CreateCategorySchema,
  CreateVariantSchema,
  CreateModifierGroupSchema,
  CreateModifierSchema,
  BulkPriceUpdateSchema,
  AvailabilityToggleSchema,
  PlatformPriceSchema,
  MenuItemQuerySchema,
} from "@pos/validators/api/menu";
import { randomUUID } from "crypto";
import menuAuditRoutes from './audit';
import item86Routes from './item-86';

export default async function menuRoutes(fastify: FastifyInstance) {
  // Register audit sub-routes
  await fastify.register(menuAuditRoutes);
  // Register item-86 sub-routes
  await fastify.register(item86Routes);

  // ── Departments ─────────────────────────────────────────────────────────────
  fastify.get("/departments", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        const rows = await db.execute(
          sql`SELECT * FROM menu_departments ORDER BY sort_order, name`,
        );
        return { data: rows.rows };
      },
    );
  });

  fastify.post("/departments", async (request: FastifyRequest, reply) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const body = request.body as any;
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        const id = randomUUID();
        await db.execute(sql`
        INSERT INTO menu_departments (id, tenant_id, name, sort_order)
        VALUES (${id}, ${tenantId}, ${body.name}, ${body.sort_order ?? 0})
      `);
        reply.code(201);
        return { id };
      },
    );
  });

  fastify.patch("/departments/:id", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params;
    const body = request.body as any;
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        // B-007: AND tenant_id prevents cross-tenant updates.
        const result = await db.execute(sql`
        UPDATE menu_departments SET
          name = COALESCE(${body.name ?? null}, name),
          sort_order = COALESCE(${body.sort_order ?? null}, sort_order),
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

  // ── Categories ───────────────────────────────────────────────────────────────
  fastify.get("/categories", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        const rows = await db.execute(
          sql`SELECT * FROM menu_categories WHERE is_active = true ORDER BY sort_order, name`,
        );
        return { data: rows.rows };
      },
    );
  });

  fastify.post("/categories", async (request: FastifyRequest, reply) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const body = CreateCategorySchema.parse(request.body);
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        const id = randomUUID();
        await db.execute(sql`
        INSERT INTO menu_categories (id, tenant_id, name, description, department_id, image_url, is_active, sort_order)
        VALUES (${id}, ${tenantId}, ${body.name}, ${body.description}, ${body.department_id}, ${body.image_url}, ${body.is_active}, ${body.sort_order})
      `);
        reply.code(201);
        return { id };
      },
    );
  });

  fastify.patch("/categories/:id", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params;
    const body = CreateCategorySchema.partial().parse(request.body);
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        // B-007: AND tenant_id prevents cross-tenant updates.
        const result = await db.execute(sql`
        UPDATE menu_categories SET
          name = COALESCE(${body.name ?? null}, name),
          description = COALESCE(${body.description ?? null}, description),
          is_active = COALESCE(${body.is_active ?? null}, is_active),
          sort_order = COALESCE(${body.sort_order ?? null}, sort_order),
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

  fastify.delete("/categories/:id", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params;
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        // B-007: AND tenant_id prevents soft-deleting another tenant's category.
        const delResult = await db.execute(
          sql`UPDATE menu_categories SET is_active = false, updated_at = now() WHERE id = ${id} AND tenant_id = ${tenantId}`,
        );
        if ((delResult as any).rowCount !== 1) {
          const err = new Error("Not found") as any;
          err.statusCode = 404;
          err.code = "NOT_FOUND";
          throw err;
        }
        return { success: true };
      },
    );
  });

  // ── Items ────────────────────────────────────────────────────────────────────
  fastify.get("/items", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const q = MenuItemQuerySchema.parse((request as any).query);
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        const rows = await db.execute(sql`
        SELECT mi.*, mc.name as category_name FROM menu_items mi
        LEFT JOIN menu_categories mc ON mi.category_id = mc.id
        WHERE 1=1
          ${q.category_id ? sql`AND mi.category_id = ${q.category_id}` : sql``}
          ${q.active !== undefined ? sql`AND mi.status = ${q.active ? 'active' : 'inactive'}` : sql``}
          ${q.search ? sql`AND mi.name ILIKE ${`%${q.search}%`}` : sql``}
        ORDER BY mi.sort_order, mi.name
        LIMIT ${q.limit}
      `);
        const mappedRows = rows.rows.map((r: any) => ({
          ...r,
          base_price: Number(r.base_price_pkr),
          is_active: r.status === 'active'
        }));
        return { data: mappedRows, limit: q.limit };
      },
    );
  });

  fastify.post("/items", async (request: FastifyRequest, reply) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const body = CreateMenuItemSchema.parse(request.body);
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        const id = randomUUID();
        await db.execute(sql`
        INSERT INTO menu_items (id, tenant_id, category_id, name, description, base_price_pkr, image_url, status, sort_order)
        VALUES (${id}, ${tenantId}, ${body.category_id}, ${body.name}, ${body.description}, ${body.base_price}, ${body.image_url}, ${body.is_active ? 'active' : 'inactive'}::menu_item_status, ${body.sort_order})
      `);
        reply.code(201);
        return { id };
      },
    );
  });

  fastify.patch("/items/:id", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params;
    const body = UpdateMenuItemSchema.parse(request.body);
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        // B-007: AND tenant_id prevents cross-tenant updates.
        const itemResult = await db.execute(sql`
        UPDATE menu_items SET
          name = COALESCE(${body.name ?? null}, name),
          description = COALESCE(${body.description ?? null}, description),
          category_id = COALESCE(${body.category_id ?? null}, category_id),
          base_price_pkr = COALESCE(${body.base_price ?? null}, base_price_pkr),
          image_url = COALESCE(${body.image_url ?? null}, image_url),
          status = COALESCE(${body.is_active === true ? 'active' : (body.is_active === false ? 'inactive' : null)}::menu_item_status, status),
          sort_order = COALESCE(${body.sort_order ?? null}, sort_order),
          updated_at = now()
        WHERE id = ${id} AND tenant_id = ${tenantId}
      `);
        if ((itemResult as any).rowCount !== 1) {
          const err = new Error("Not found") as any;
          err.statusCode = 404;
          err.code = "NOT_FOUND";
          throw err;
        }
        return { success: true };
      },
    );
  });

  fastify.delete("/items/:id", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params;
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        // B-007: AND tenant_id prevents soft-deleting another tenant's item.
        const delItemResult = await db.execute(
          sql`UPDATE menu_items SET is_active = false, updated_at = now() WHERE id = ${id} AND tenant_id = ${tenantId}`,
        );
        if ((delItemResult as any).rowCount !== 1) {
          const err = new Error("Not found") as any;
          err.statusCode = 404;
          err.code = "NOT_FOUND";
          throw err;
        }
        return { success: true };
      },
    );
  });

  fastify.post("/items/bulk-price-update", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const body = BulkPriceUpdateSchema.parse(request.body);
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        for (const itemId of body.item_ids) {
          // B-007: AND tenant_id scopes bulk price updates to this tenant only.
          if (body.price_type === "fixed") {
            await db.execute(
              sql`UPDATE menu_items SET base_price = ${body.value}, updated_at = now() WHERE id = ${itemId} AND tenant_id = ${tenantId}`,
            );
          } else if (body.price_type === "percentage_increase") {
            await db.execute(
              sql`UPDATE menu_items SET base_price = base_price * (1 + ${body.value / 100}), updated_at = now() WHERE id = ${itemId} AND tenant_id = ${tenantId}`,
            );
          } else {
            await db.execute(
              sql`UPDATE menu_items SET base_price = base_price * (1 - ${body.value / 100}), updated_at = now() WHERE id = ${itemId} AND tenant_id = ${tenantId}`,
            );
          }
        }
        return { updated: body.item_ids.length };
      },
    );
  });

  // ── Availability Toggle ──────────────────────────────────────────────────────
  fastify.post(
    "/items/:id/availability-toggle",
    async (request: FastifyRequest) => {
      const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
      const { id } = (request as any).params;
      const body = AvailabilityToggleSchema.parse(request.body);
      return withTenant(
        tenantId,
        userId,
        roleKeys[0]!,
        outletScope,
        async (db) => {
          await db.execute(sql`
        INSERT INTO item_availability_toggles (id, tenant_id, item_id, outlet_id, is_available, toggled_by)
        VALUES (${randomUUID()}, ${tenantId}, ${id}, ${body.outlet_id}, ${body.is_available}, ${userId})
        ON CONFLICT (item_id, outlet_id) DO UPDATE SET is_available = ${body.is_available}, updated_at = now()
      `);
          return { success: true };
        },
      );
    },
  );

  // ── Variants ──────────────────────────────────────────────────────────────────
  fastify.get("/items/:id/variants", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params;
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        const rows = await db.execute(
          sql`SELECT * FROM item_variants WHERE item_id = ${id}`,
        );
        return { data: rows.rows };
      },
    );
  });

  fastify.post(
    "/items/:id/variants",
    async (request: FastifyRequest, reply) => {
      const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
      const { id } = (request as any).params;
      const body = CreateVariantSchema.parse(request.body);
      return withTenant(
        tenantId,
        userId,
        roleKeys[0]!,
        outletScope,
        async (db) => {
          const varId = randomUUID();
          await db.execute(sql`
        INSERT INTO item_variants (id, tenant_id, item_id, name, price_delta, is_default)
        VALUES (${varId}, ${tenantId}, ${id}, ${body.name}, ${body.price_delta}, ${body.is_default})
      `);
          reply.code(201);
          return { id: varId };
        },
      );
    },
  );

  // ── Modifier Groups & Modifiers ───────────────────────────────────────────────
  fastify.get("/modifier-groups", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        const rows = await db.execute(sql`
        SELECT mg.*, json_agg(m.*) FILTER (WHERE m.id IS NOT NULL) as modifiers
        FROM modifier_groups mg
        LEFT JOIN modifiers m ON mg.id = m.group_id
        GROUP BY mg.id ORDER BY mg.name
      `);
        return { data: rows.rows };
      },
    );
  });

  fastify.post("/modifier-groups", async (request: FastifyRequest, reply) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const body = CreateModifierGroupSchema.parse(request.body);
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        const id = randomUUID();
        await db.execute(sql`
        INSERT INTO modifier_groups (id, tenant_id, name, min_select, max_select)
        VALUES (${id}, ${tenantId}, ${body.name}, ${body.min_select}, ${body.max_select})
      `);
        reply.code(201);
        return { id };
      },
    );
  });

  fastify.post("/modifiers", async (request: FastifyRequest, reply) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const body = CreateModifierSchema.parse(request.body);
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        const id = randomUUID();
        await db.execute(sql`
        INSERT INTO modifiers (id, tenant_id, group_id, name, price, is_available)
        VALUES (${id}, ${tenantId}, ${body.group_id}, ${body.name}, ${body.price}, ${body.is_available})
      `);
        reply.code(201);
        return { id };
      },
    );
  });

  // ── Platform Prices ───────────────────────────────────────────────────────────
  fastify.get("/items/:id/platform-prices", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params;
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        const rows = await db.execute(
          sql`SELECT * FROM product_platform_prices WHERE item_id = ${id}`,
        );
        return { data: rows.rows };
      },
    );
  });

  fastify.put("/items/:id/platform-prices", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params;
    const body = PlatformPriceSchema.parse(request.body);
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        for (const pp of body.prices) {
          await db.execute(sql`
          INSERT INTO product_platform_prices (id, tenant_id, item_id, platform, price)
          VALUES (${randomUUID()}, ${tenantId}, ${id}, ${pp.platform}, ${pp.price})
          ON CONFLICT (item_id, platform) DO UPDATE SET price = ${pp.price}, updated_at = now()
        `);
        }
        return { success: true };
      },
    );
  });

  // ── Menu Versions ─────────────────────────────────────────────────────────────
  fastify.get("/versions", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        const rows = await db.execute(
          sql`SELECT * FROM menu_versions ORDER BY created_at DESC LIMIT 20`,
        );
        return { data: rows.rows };
      },
    );
  });

  fastify.post("/versions", async (request: FastifyRequest, reply) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        const id = randomUUID();
        await db.execute(sql`
        INSERT INTO menu_versions (id, tenant_id, created_by, status)
        VALUES (${id}, ${tenantId}, ${userId}, 'draft')
      `);
        reply.code(201);
        return { id };
      },
    );
  });

  fastify.post("/versions/:id/publish", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params;
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        // B-007: AND tenant_id prevents publishing another tenant's menu version.
        const pubResult = await db.execute(
          sql`UPDATE menu_versions SET status = 'published', published_at = now() WHERE id = ${id} AND tenant_id = ${tenantId}`,
        );
        if ((pubResult as any).rowCount !== 1) {
          const err = new Error("Not found") as any;
          err.statusCode = 404;
          err.code = "NOT_FOUND";
          throw err;
        }
        return { success: true };
      },
    );
  });
}
