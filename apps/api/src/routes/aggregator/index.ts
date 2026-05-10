/**
 * Aggregator Integration API — TRANSFORMATION_PLAN Phase 8
 *
 * CRUD for aggregator configurations and manual order ingestion.
 * Endpoints:
 *   GET    /aggregator/configs                    — list configs per outlet
 *   POST   /aggregator/configs                     — create config
 *   PATCH  /aggregator/configs/:id                — update config
 *   DELETE /aggregator/configs/:id                — soft-delete (set is_active=false)
 *   POST   /aggregator/orders/ingest               — manually ingest aggregator order
 *   GET    /aggregator/orders                     — list aggregator orders
 *   GET    /aggregator/reconciliation             — reconciliation report
 *
 * Source: qsr_complete_operational_guide_v2.md §21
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

const ALLOWED_ROLES = ["owner", "branch_manager", "cashier"];

export default async function aggregatorRoutes(fastify: FastifyInstance) {
  // ── Helper: check role ───────────────────────────────────────────────────
  const assertRole = (roleKeys: string[]) => {
    if (!roleKeys.some((r) => ALLOWED_ROLES.includes(r))) {
      throw { statusCode: 403, message: "Requires owner, branch_manager, or cashier role." };
    }
  };

  // ── List aggregator configs ────────────────────────────────────────────────
  fastify.get("/configs", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser as AuthUser;
    assertRole(roleKeys);

    const query = request.query as Record<string, string>;
    const outletId = query.outletId || null;

    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      const rows = await db.execute(sql`
        SELECT
          ac.id,
          ac.outlet_id,
          ac.platform,
          ac.commission_pct,
          ac.settlement_cycle_days,
          ac.tax_treatment,
          ac.is_active,
          ac.created_at,
          o.name AS outlet_name
        FROM aggregator_configs ac
        LEFT JOIN outlets o ON o.id = ac.outlet_id
        WHERE ac.tenant_id = ${tenantId}
          AND (${outletId} IS NULL OR ac.outlet_id = ${outletId}::uuid)
        ORDER BY ac.platform, o.name
      `);
      return { data: rows.rows };
    });
  });

  // ── Create aggregator config ───────────────────────────────────────────────
  fastify.post("/configs", async (request: FastifyRequest, reply) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser as AuthUser;
    if (!roleKeys.includes("owner") && !roleKeys.includes("branch_manager")) {
      throw { statusCode: 403, message: "Requires owner or branch_manager role." };
    }

    const body = request.body as any;
    const { outlet_id, platform, commission_pct, settlement_cycle_days, tax_treatment, api_key_encrypted } = body;

    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      const id = randomUUID();
      await db.execute(sql`
        INSERT INTO aggregator_configs (
          id, tenant_id, outlet_id, platform, commission_pct,
          settlement_cycle_days, tax_treatment, api_key_encrypted, is_active
        )
        VALUES (
          ${id}, ${tenantId}, ${outlet_id}, ${platform},
          ${commission_pct ?? 0}, ${settlement_cycle_days ?? 7},
          ${tax_treatment ?? "exclusive"}, ${api_key_encrypted ?? null}, true
        )
      `);
      reply.code(201);
      return { id, message: "Aggregator config created." };
    });
  });

  // ── Update aggregator config ─────────────────────────────────────────────
  fastify.patch("/configs/:id", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser as AuthUser;
    if (!roleKeys.includes("owner") && !roleKeys.includes("branch_manager")) {
      throw { statusCode: 403, message: "Requires owner or branch_manager role." };
    }

    const { id } = (request as any).params;
    const body = request.body as any;

    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      const result = await db.execute(sql`
        UPDATE aggregator_configs
        SET
          commission_pct = COALESCE(${body.commission_pct ?? null}, commission_pct),
          settlement_cycle_days = COALESCE(${body.settlement_cycle_days ?? null}, settlement_cycle_days),
          tax_treatment = COALESCE(${body.tax_treatment ?? null}, tax_treatment),
          api_key_encrypted = COALESCE(${body.api_key_encrypted ?? null}, api_key_encrypted),
          is_active = COALESCE(${body.is_active ?? null}, is_active),
          updated_at = now()
        WHERE id = ${id} AND tenant_id = ${tenantId}
      `);
      if ((result as any).rowCount !== 1) {
        throw { statusCode: 404, message: "Config not found." };
      }
      return { success: true, message: "Aggregator config updated." };
    });
  });

  // ── Soft-delete aggregator config ──────────────────────────────────────────
  fastify.delete("/configs/:id", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser as AuthUser;
    if (!roleKeys.includes("owner")) {
      throw { statusCode: 403, message: "Requires owner role." };
    }

    const { id } = (request as any).params;

    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      const result = await db.execute(sql`
        UPDATE aggregator_configs
        SET is_active = false, updated_at = now()
        WHERE id = ${id} AND tenant_id = ${tenantId}
      `);
      if ((result as any).rowCount !== 1) {
        throw { statusCode: 404, message: "Config not found." };
      }
      return { success: true, message: "Aggregator config deactivated." };
    });
  });

  // ── Ingest aggregator order (manual entry) ─────────────────────────────────
  fastify.post("/orders/ingest", async (request: FastifyRequest, reply) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser as AuthUser;
    assertRole(roleKeys);

    const body = request.body as any;
    const {
      outlet_id,
      platform,
      aggregator_order_id,
      customer_name,
      customer_phone,
      order_channel,
      is_prepaid,
      cod_amount,
      items, // array of { menu_item_id, qty, unit_price_pkr }
      delivery_charge_pkr,
      service_charge_pkr,
    } = body;

    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      // Validate aggregator is configured for this outlet
      const configRows = await db.execute(sql`
        SELECT id FROM aggregator_configs
        WHERE tenant_id = ${tenantId}
          AND outlet_id = ${outlet_id}
          AND platform = ${platform}
          AND is_active = true
        LIMIT 1
      `);
      if (configRows.rows.length === 0) {
        throw {
          statusCode: 400,
          message: `Aggregator ${platform} is not configured for this outlet.`,
        };
      }

      const orderId = randomUUID();
      const now = new Date().toISOString();

      // Compute totals
      let subtotal = 0;
      for (const item of items || []) {
        subtotal += (item.qty || 1) * (item.unit_price_pkr || 0);
      }

      const taxRate = 0.16; // Default 16% GST — should be fetched from branch config
      const tax = Math.round(subtotal * taxRate);
      const grandTotal = subtotal + tax + (delivery_charge_pkr || 0) + (service_charge_pkr || 0);

      // Resolve required foreign keys for aggregator orders
      const bdRow = await db.execute(sql`
        SELECT id FROM business_days
        WHERE tenant_id = ${tenantId} AND outlet_id = ${outlet_id}
        ORDER BY created_at DESC LIMIT 1
      `);
      const businessDayId = (bdRow.rows[0] as any)?.id ?? null;

      const regRow = await db.execute(sql`
        SELECT id FROM pos_registers
        WHERE tenant_id = ${tenantId} AND outlet_id = ${outlet_id}
        LIMIT 1
      `);
      const registerId = (regRow.rows[0] as any)?.id ?? null;

      const billRow = await db.execute(sql`
        SELECT COALESCE(MAX(bill_number), 0) + 1 AS next_bill
        FROM orders
        WHERE tenant_id = ${tenantId} AND outlet_id = ${outlet_id}
      `);
      const billNumber = (billRow.rows[0] as any)?.next_bill ?? 1;
      const pltNumber = `AGG-${platform.substring(0, 3).toUpperCase()}-${orderId.slice(-6)}`;

      // Insert order with type='aggregator'
      await db.execute(sql`
        INSERT INTO orders (
          id, tenant_id, outlet_id, business_day_id, register_id, bill_number, plt_number,
          type, status, cashier_user_id, menu_version_id, device_id, hlc_timestamp,
          customer_name, customer_phone, order_channel,
          subtotal_pkr, tax_pkr, total_pkr,
          delivery_charge_pkr, service_charge_pkr,
          aggregator_platform, aggregator_order_id,
          is_prepaid, cod_amount,
          created_by, created_at
        )
        VALUES (
          ${orderId}, ${tenantId}, ${outlet_id}, ${businessDayId}, ${registerId}, ${billNumber}, ${pltNumber},
          'aggregator', 'paid', ${userId}, ${registerId}, ${registerId}, ${now},
          ${customer_name ?? null}, ${customer_phone ?? null}, ${order_channel ?? platform},
          ${subtotal}, ${tax}, ${grandTotal},
          ${delivery_charge_pkr ?? 0}, ${service_charge_pkr ?? 0},
          ${platform}, ${aggregator_order_id},
          ${is_prepaid ?? true}, ${cod_amount ?? 0},
          ${userId}, ${now}
        )
      `);

      // Insert order items
      for (const item of items || []) {
        const lineId = randomUUID();
        await db.execute(sql`
          INSERT INTO order_items (
            id, order_id, menu_item_id, qty,
            unit_price_pkr, line_total_pkr
          )
          VALUES (
            ${lineId}, ${orderId}, ${item.menu_item_id},
            ${item.qty || 1},
            ${item.unit_price_pkr || 0},
            ${(item.qty || 1) * (item.unit_price_pkr || 0)}
          )
        `);
      }

      // Emit audit event
      await db.execute(sql`
        INSERT INTO audit_logs (tenant_id, actor_id, action, module, resource_type, resource_id, metadata, created_at)
        VALUES (
          ${tenantId}, ${userId}, 'aggregator:order_ingested',
          'aggregator', 'order', ${orderId},
          ${JSON.stringify({ platform, aggregator_order_id, outlet_id })},
          ${now}
        )
      `);

      reply.code(201);
      return {
        id: orderId,
        message: "Aggregator order ingested.",
        total_pkr: grandTotal,
      };
    });
  });

  // ── List aggregator orders ─────────────────────────────────────────────────
  fastify.get("/orders", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser as AuthUser;
    assertRole(roleKeys);

    const query = request.query as Record<string, string>;
    const outletId = query.outletId || null;
    const platform = query.platform || null;
    const from = query.from || null;
    const to = query.to || null;
    const page = Math.max(1, parseInt(query.page || "1", 10));
    const pageSize = Math.min(200, Math.max(1, parseInt(query.pageSize || "50", 10)));
    const offset = (page - 1) * pageSize;

    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      const rows = await db.execute(sql`
        SELECT
          o.id,
          o.outlet_id,
          o.aggregator_platform,
          o.aggregator_order_id,
          o.customer_name,
          o.customer_phone,
          o.order_channel,
          o.is_prepaid,
          o.cod_amount,
          o.subtotal_pkr,
          o.tax_pkr,
          o.total_pkr,
          o.status,
          o.created_at,
          ou.name AS outlet_name
        FROM orders o
        LEFT JOIN outlets ou ON ou.id = o.outlet_id
        WHERE o.tenant_id = ${tenantId}
          AND o.type = 'aggregator'
          AND (${outletId} IS NULL OR o.outlet_id = ${outletId}::uuid)
          AND (${platform} IS NULL OR o.aggregator_platform = ${platform})
          AND (${from} IS NULL OR o.created_at >= ${from}::timestamptz)
          AND (${to} IS NULL OR o.created_at <= ${to}::timestamptz)
        ORDER BY o.created_at DESC
        LIMIT ${pageSize} OFFSET ${offset}
      `);

      const countRow = await db.execute(sql`
        SELECT COUNT(*) AS total
        FROM orders o
        WHERE o.tenant_id = ${tenantId}
          AND o.type = 'aggregator'
          AND (${outletId} IS NULL OR o.outlet_id = ${outletId}::uuid)
          AND (${platform} IS NULL OR o.aggregator_platform = ${platform})
          AND (${from} IS NULL OR o.created_at >= ${from}::timestamptz)
          AND (${to} IS NULL OR o.created_at <= ${to}::timestamptz)
      `);

      const total = parseInt((countRow.rows[0] as any).total, 10);

      return {
        data: rows.rows,
        pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
      };
    });
  });

  // ── Reconciliation report ──────────────────────────────────────────────────
  fastify.get("/reconciliation", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser as AuthUser;
    if (!roleKeys.includes("owner") && !roleKeys.includes("branch_manager") && !roleKeys.includes("accountant")) {
      throw { statusCode: 403, message: "Requires owner, branch_manager, or accountant role." };
    }

    const query = request.query as Record<string, string>;
    const outletId = query.outletId || null;
    const platform = query.platform || null;
    const from = query.from || null;
    const to = query.to || null;

    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      // Per-aggregator summary
      const summaryRows = await db.execute(sql`
        SELECT
          o.aggregator_platform AS platform,
          COUNT(*)::int AS total_orders,
          COALESCE(SUM(o.subtotal_pkr), 0)::int AS gross_revenue,
          COALESCE(SUM(
            o.subtotal_pkr * (ac.commission_pct / 100)
          ), 0)::int AS commission,
          COALESCE(SUM(o.total_pkr), 0)::int AS net_revenue,
          ac.settlement_cycle_days,
          ac.tax_treatment
        FROM orders o
        LEFT JOIN aggregator_configs ac
          ON ac.tenant_id = o.tenant_id
          AND ac.outlet_id = o.outlet_id
          AND ac.platform = o.aggregator_platform
        WHERE o.tenant_id = ${tenantId}
          AND o.type = 'aggregator'
          AND (${outletId} IS NULL OR o.outlet_id = ${outletId}::uuid)
          AND (${platform} IS NULL OR o.aggregator_platform = ${platform})
          AND (${from} IS NULL OR o.created_at >= ${from}::timestamptz)
          AND (${to} IS NULL OR o.created_at <= ${to}::timestamptz)
        GROUP BY o.aggregator_platform, ac.settlement_cycle_days, ac.tax_treatment
        ORDER BY gross_revenue DESC
      `);

      // Daily breakdown
      const dailyRows = await db.execute(sql`
        SELECT
          date_trunc('day', o.created_at AT TIME ZONE 'Asia/Karachi')::date AS date,
          o.aggregator_platform AS platform,
          COUNT(*)::int AS orders,
          COALESCE(SUM(o.subtotal_pkr), 0)::int AS gross_revenue,
          COALESCE(SUM(o.total_pkr), 0)::int AS net_revenue
        FROM orders o
        WHERE o.tenant_id = ${tenantId}
          AND o.type = 'aggregator'
          AND (${outletId} IS NULL OR o.outlet_id = ${outletId}::uuid)
          AND (${platform} IS NULL OR o.aggregator_platform = ${platform})
          AND (${from} IS NULL OR o.created_at >= ${from}::timestamptz)
          AND (${to} IS NULL OR o.created_at <= ${to}::timestamptz)
        GROUP BY 1, 2
        ORDER BY 1 DESC, 2
      `);

      return {
        summary: summaryRows.rows,
        daily: dailyRows.rows,
      };
    });
  });
}
