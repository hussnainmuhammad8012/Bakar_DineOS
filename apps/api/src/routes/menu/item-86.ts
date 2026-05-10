/**
 * Item 86 (Out of Stock) API — TRANSFORMATION_PLAN Phase 8
 *
 * Endpoints:
 *   POST /menu/items/:id/86     — mark item as out of stock (Kitchen Staff, Branch Manager, Owner)
 *   POST /menu/items/:id/un-86  — restore item availability (Store Keeper, Branch Manager, Owner)
 *   GET  /menu/items/86/history — list 86 events for outlet
 *
 * Source: qsr_complete_operational_guide_v2.md §13.7
 * Rule: Kitchen Staff can trigger 86; only Store Keeper / Branch Manager / Owner can un-86.
 */
import type { FastifyInstance, FastifyRequest } from "fastify";
import { withTenant, sql } from "@pos/db/client";
import { randomUUID } from "crypto";

interface AuthUser {
  tenantId: string;
  id: string;
  roleKeys: string[];
  outletScope: string | "all";
}

const TRIGGER_ROLES = ["kitchen_staff", "branch_manager", "owner"];
const RESTORE_ROLES = ["inventory_staff", "branch_manager", "owner", "store_keeper"];

export default async function item86Routes(fastify: FastifyInstance) {
  // ── Trigger 86 (mark out of stock) ─────────────────────────────────────────
  fastify.post("/items/:id/86", async (request: FastifyRequest, reply) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser as AuthUser;

    if (!roleKeys.some((r) => TRIGGER_ROLES.includes(r))) {
      throw {
        statusCode: 403,
        message: "Requires kitchen_staff, branch_manager, or owner role.",
      };
    }

    const { id: menuItemId } = (request as any).params;
    const body = request.body as any;
    const { outlet_id, reason, station_id } = body;

    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      const now = new Date().toISOString();

      // Verify menu item exists and belongs to tenant
      const itemRows = await db.execute(sql`
        SELECT id, name, is_available FROM menu_items
        WHERE id = ${menuItemId} AND tenant_id = ${tenantId}
      `);
      if (itemRows.rows.length === 0) {
        throw { statusCode: 404, message: "Menu item not found." };
      }

      // Check if already 86'd for this outlet
      const existingRows = await db.execute(sql`
        SELECT id FROM item_86_events
        WHERE tenant_id = ${tenantId}
          AND outlet_id = ${outlet_id}
          AND menu_item_id = ${menuItemId}
          AND reversed_at IS NULL
        LIMIT 1
      `);
      if (existingRows.rows.length > 0) {
        throw { statusCode: 409, message: "Item is already marked out of stock for this outlet." };
      }

      // Insert 86 event
      const eventId = randomUUID();
      await db.execute(sql`
        INSERT INTO item_86_events (
          id, tenant_id, outlet_id, menu_item_id,
          triggered_by, triggered_at, reason
        )
        VALUES (
          ${eventId}, ${tenantId}, ${outlet_id}, ${menuItemId},
          ${userId}, ${now}, ${reason ?? null}
        )
      `);

      // Update menu item availability for this outlet via outlet_menu_overrides
      await db.execute(sql`
        INSERT INTO outlet_menu_overrides (
          id, tenant_id, outlet_id, menu_item_id, is_available, updated_at
        )
        VALUES (
          ${randomUUID()}, ${tenantId}, ${outlet_id}, ${menuItemId},
          false, ${now}
        )
        ON CONFLICT (tenant_id, outlet_id, menu_item_id)
        DO UPDATE SET
          is_available = false,
          updated_at = ${now}
      `);

      // Emit audit event
      await db.execute(sql`
        INSERT INTO audit_logs (
          tenant_id, actor_id, action, module,
          resource_type, resource_id, metadata, created_at
        )
        VALUES (
          ${tenantId}, ${userId}, 'item.86_triggered', 'menu',
          'menu_item', ${menuItemId},
          ${JSON.stringify({ outlet_id, reason, station_id })},
          ${now}
        )
      `);

      reply.code(201);
      return {
        id: eventId,
        message: "Item marked as out of stock.",
        item: (itemRows.rows[0] as any).name,
      };
    });
  });

  // ── Un-86 (restore item availability) ────────────────────────────────────
  fastify.post("/items/:id/un-86", async (request: FastifyRequest, reply) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser as AuthUser;

    if (!roleKeys.some((r) => RESTORE_ROLES.includes(r))) {
      throw {
        statusCode: 403,
        message: "Requires inventory_staff, store_keeper, branch_manager, or owner role.",
      };
    }

    const { id: menuItemId } = (request as any).params;
    const body = request.body as any;
    const { outlet_id, reason } = body;

    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      const now = new Date().toISOString();

      // Find active 86 event
      const eventRows = await db.execute(sql`
        SELECT id FROM item_86_events
        WHERE tenant_id = ${tenantId}
          AND outlet_id = ${outlet_id}
          AND menu_item_id = ${menuItemId}
          AND reversed_at IS NULL
        ORDER BY triggered_at DESC
        LIMIT 1
      `);
      if (eventRows.rows.length === 0) {
        throw { statusCode: 404, message: "No active 86 event found for this item." };
      }
      const eventId = (eventRows.rows[0] as any).id;

      // Update 86 event as reversed
      await db.execute(sql`
        UPDATE item_86_events
        SET reversed_by = ${userId}, reversed_at = ${now}
        WHERE id = ${eventId}
      `);

      // Restore menu item availability
      await db.execute(sql`
        INSERT INTO outlet_menu_overrides (
          id, tenant_id, outlet_id, menu_item_id, is_available, updated_at
        )
        VALUES (
          ${randomUUID()}, ${tenantId}, ${outlet_id}, ${menuItemId},
          true, ${now}
        )
        ON CONFLICT (tenant_id, outlet_id, menu_item_id)
        DO UPDATE SET
          is_available = true,
          updated_at = ${now}
      `);

      // Emit audit event
      await db.execute(sql`
        INSERT INTO audit_logs (
          tenant_id, actor_id, action, module,
          resource_type, resource_id, metadata, created_at
        )
        VALUES (
          ${tenantId}, ${userId}, 'item.86_reverted', 'menu',
          'menu_item', ${menuItemId},
          ${JSON.stringify({ outlet_id, reason, basis: "manual" })},
          ${now}
        )
      `);

      reply.code(200);
      return {
        id: eventId,
        message: "Item restored to available.",
      };
    });
  });

  // ── List 86 history ────────────────────────────────────────────────────────
  fastify.get("/86/history", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser as AuthUser;

    const query = request.query as Record<string, string>;
    const outletId = query.outletId || null;
    const menuItemId = query.menuItemId || null;
    const from = query.from || null;
    const to = query.to || null;
    const page = Math.max(1, parseInt(query.page || "1", 10));
    const pageSize = Math.min(200, Math.max(1, parseInt(query.pageSize || "50", 10)));
    const offset = (page - 1) * pageSize;

    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      const rows = await db.execute(sql`
        SELECT
          e.id,
          e.outlet_id,
          e.menu_item_id,
          mi.name AS menu_item_name,
          e.triggered_by,
          COALESCE(u1.display_name, u1.full_name) AS triggered_by_name,
          e.triggered_at,
          e.reversed_by,
          COALESCE(u2.display_name, u2.full_name) AS reversed_by_name,
          e.reversed_at,
          e.reason,
          CASE WHEN e.reversed_at IS NULL THEN 'active' ELSE 'resolved' END AS status,
          EXTRACT(EPOCH FROM (COALESCE(e.reversed_at, now()) - e.triggered_at)) / 3600 AS duration_hours
        FROM item_86_events e
        LEFT JOIN menu_items mi ON mi.id = e.menu_item_id
        LEFT JOIN users u1 ON u1.id = e.triggered_by
        LEFT JOIN users u2 ON u2.id = e.reversed_by
        WHERE e.tenant_id = ${tenantId}
          AND (${outletId} IS NULL OR e.outlet_id = ${outletId}::uuid)
          AND (${menuItemId} IS NULL OR e.menu_item_id = ${menuItemId}::uuid)
          AND (${from} IS NULL OR e.triggered_at >= ${from}::timestamptz)
          AND (${to} IS NULL OR e.triggered_at <= ${to}::timestamptz)
        ORDER BY e.triggered_at DESC
        LIMIT ${pageSize} OFFSET ${offset}
      `);

      const countRow = await db.execute(sql`
        SELECT COUNT(*) AS total
        FROM item_86_events e
        WHERE e.tenant_id = ${tenantId}
          AND (${outletId} IS NULL OR e.outlet_id = ${outletId}::uuid)
          AND (${menuItemId} IS NULL OR e.menu_item_id = ${menuItemId}::uuid)
          AND (${from} IS NULL OR e.triggered_at >= ${from}::timestamptz)
          AND (${to} IS NULL OR e.triggered_at <= ${to}::timestamptz)
      `);

      const total = parseInt((countRow.rows[0] as any).total, 10);

      return {
        data: rows.rows,
        pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
      };
    });
  });
}
