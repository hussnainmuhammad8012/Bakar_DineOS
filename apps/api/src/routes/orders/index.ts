/**
 * Orders API (Part 6.5)
 * POST   /api/v1/orders
 * GET    /api/v1/orders
 * GET    /api/v1/orders/:id
 * PATCH  /api/v1/orders/:id
 * DELETE /api/v1/orders/:id  (void)
 * POST   /api/v1/orders/:id/items
 * PATCH  /api/v1/orders/:id/items/:item_id
 * DELETE /api/v1/orders/:id/items/:item_id
 * POST   /api/v1/orders/:id/hold
 * POST   /api/v1/orders/:id/release
 * POST   /api/v1/orders/:id/discount
 * DELETE /api/v1/orders/:id/discount
 * POST   /api/v1/orders/:id/payments
 * POST   /api/v1/orders/:id/split-bill
 * POST   /api/v1/orders/:id/print-receipt
 * POST   /api/v1/orders/:id/print-kitchen-ticket
 * GET    /api/v1/orders/:id/status-history
 * GET    /api/v1/orders/:id/audit-trail
 * POST   /api/v1/orders/:id/return
 * GET    /api/v1/sale-returns
 * GET    /api/v1/bills/search
 *
 * Security fixes:
 *   B-007 — every UPDATE and DELETE includes AND tenant_id = ${tenantId} and
 *            checks rowCount === 1 (returns 404 if not found).
 *   B-012 — POST / validates outlet, business_day, and menu_version ownership
 *            before the INSERT.
 */
import type { FastifyError, FastifyInstance, FastifyRequest } from "fastify";
import { withTenant, sql } from "@pos/db/client";
import { auditWrite } from "../../middleware/audit-write.ts";
import {
  calculateOrder,
  resolveAdapters,
  buildFbrPayload,
} from "@pos/tax-engine";
import type {
  CalculateOrderInput,
  PaidOrder,
  AuthorityCode,
} from "@pos/tax-engine";
import { inventoryQueue, fbrQueue } from "../../queues.ts";
import {
  CreateOrderSchema,
  UpdateOrderSchema,
  AddOrderItemSchema,
  ApplyDiscountSchema,
  CreatePaymentSchema,
  OrderQuerySchema,
} from "@pos/validators/api/orders";
import { randomUUID } from "crypto";
import { withIdempotency } from "../../middleware/idempotency.ts";
import { logger } from "@pos/logger";
import jwt from "jsonwebtoken";
import {
  verifyElevationToken,
  isElevationTokenV2Enabled,
  isSelfApprovalGuardEnabled,
} from "@pos/auth";
import { routeAuditorPriorityFlags } from "../../services/auditor-flag-router.ts";
import { emitSelfApprovalBlockedAudit } from "../../middleware/self-approval-guard.ts";
import { registerKdsOrderRoutes } from "./kds.ts";
import { registerCancelOrderRoutes } from "./cancel.ts";
import { registerRefundOrderRoutes } from "./refund.ts";
import { registerOrderEditLockRoutes } from "./edit-lock.ts";
import { registerReceiptReprintRoutes } from "./receipt-reprint.ts";

// ─── Fraud divergence threshold (B-008) ──────────────────────────────────────
// Log a warning when client-sent price differs from server-computed price
// by more than this fraction (but always use the server value).
const FRAUD_DIVERGENCE_THRESHOLD = 0.05; // 5 %

function logFraudDivergenceIfNeeded(
  field: string,
  clientValue: number | undefined,
  serverValue: number,
  orderId: string,
): void {
  if (clientValue === undefined || serverValue === 0) return;
  const diff = Math.abs(clientValue - serverValue) / serverValue;
  if (diff > FRAUD_DIVERGENCE_THRESHOLD) {
    logger.warn(
      {
        orderId,
        field,
        clientValue,
        serverValue,
        divergencePct: (diff * 100).toFixed(2),
      },
      "[anti-fraud] Client-sent price diverges significantly from server-computed value",
    );
  }
}

/** Throw a 404/403 without leaking cross-tenant information. */
function notFoundOrForbidden(code = "NOT_FOUND"): never {
  const err = new Error("Not found") as Error & {
    statusCode: number;
    code: string;
  };
  err.statusCode = 404;
  err.code = code;
  throw err;
}

export default async function ordersRoutes(fastify: FastifyInstance) {
  registerKdsOrderRoutes(fastify);
  await registerCancelOrderRoutes(fastify, {});
  await registerRefundOrderRoutes(fastify, {});
  await registerOrderEditLockRoutes(fastify, {});
  await registerReceiptReprintRoutes(fastify, {});

  // ── GET /api/v1/orders ──────────────────────────────────────────────────────
  fastify.get("/", async (request: FastifyRequest, reply) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const orderReadRoles = new Set([
      "owner", "admin", "outlet_manager", "manager", "accountant", "auditor",
    ]);
    if (!roleKeys.some((role) => orderReadRoles.has(role))) {
      return reply.code(403).send({ error: "FORBIDDEN" });
    }
    const q = OrderQuerySchema.parse((request as any).query);

    // Map mobile aliases → DB enum values and validate against known enum
    const STATUS_ALIAS: Record<string, string> = { in_kitchen: "sent_to_kitchen" };
    const VALID_STATUSES = new Set([
      "open", "sent_to_kitchen", "partially_ready", "ready", "served",
      "partially_paid", "paid", "printed", "voided", "refunded", "hold", "cancelled",
    ]);
    const statuses = q.status
      ? q.status.split(",").map((s) => STATUS_ALIAS[s.trim()] ?? s.trim()).filter((s) => VALID_STATUSES.has(s))
      : [];

    // Build status SQL fragment — single value uses =, multiple values use = ANY(ARRAY[...])
    const statusFilter =
      statuses.length === 0
        ? sql``
        : statuses.length === 1
          ? sql`AND o.status = ${statuses[0]}`
          : sql`AND o.status = ANY(ARRAY[${sql.join(statuses.map((s) => sql`${s}`), sql`, `)}]::order_status[])`;

    return withTenant(
      tenantId,
      userId,
      roleKeys[0] ?? "cashier",
      outletScope,
      async (db) => {
        const rows = await db.execute(sql`
        SELECT o.*, u.full_name as cashier_name, ft.name as table_name
        FROM orders o
        LEFT JOIN users u ON o.cashier_user_id = u.id
        LEFT JOIN floor_tables ft
          ON ft.id = o.table_id
          AND ft.tenant_id = o.tenant_id
          AND ft.outlet_id = o.outlet_id
        WHERE 1=1
          ${q.outlet_id ? sql`AND o.outlet_id = ${q.outlet_id}` : sql``}
          ${statusFilter}
          ${q.type ? sql`AND o.order_type = ${q.type}` : sql``}
          ${q.since ? sql`AND o.created_at >= ${q.since}` : sql``}
        ORDER BY o.created_at DESC
        LIMIT ${q.limit}
      `);
        return { data: rows.rows, limit: q.limit };
      },
    );
  });

  // ─── POST /api/v1/orders ───────────────────────────────────────────────────────────
  // B-008: call calculateOrder; persist SERVER-COMPUTED prices only.
  // B-011: honour X-Idempotency-Key header.
  fastify.post("/", async (request: FastifyRequest, reply) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const body = CreateOrderSchema.parse(request.body);

    return withIdempotency(request, reply, async () =>
      withTenant(
        tenantId,
        userId,
        roleKeys[0] ?? "cashier",
        outletScope,
        async (db) => {
          // ── B-012: Pre-insert ownership validation ──────────────────────────────
          const outletCheck = await db.execute(sql`
          SELECT id FROM outlets WHERE id = ${body.outlet_id} AND tenant_id = ${tenantId} LIMIT 1
        `);
          if (outletCheck.rows.length === 0) {
            const err = new Error(
              "Outlet does not belong to this tenant",
            ) as any;
            err.statusCode = 403;
            err.code = "OUTLET_FORBIDDEN";
            throw err;
          }

          const bdCheck = await db.execute(sql`
          SELECT id, status FROM business_days
          WHERE id = ${body.business_day_id} AND outlet_id = ${body.outlet_id} AND tenant_id = ${tenantId} LIMIT 1
        `);
          if (
            bdCheck.rows.length === 0 ||
            (bdCheck.rows[0] as any).status !== "open"
          ) {
            const err = new Error(
              "Business day is not open or does not belong to this outlet",
            ) as any;
            err.statusCode = 422;
            err.code = "BUSINESS_DAY_NOT_OPEN";
            throw err;
          }

          const mvCheck = await db.execute(sql`
          SELECT id FROM menu_versions WHERE id = ${body.menu_version_id} AND tenant_id = ${tenantId} LIMIT 1
        `);
          if (mvCheck.rows.length === 0) {
            const err = new Error(
              "Menu version does not belong to this tenant",
            ) as any;
            err.statusCode = 422;
            err.code = "MENU_VERSION_INVALID";
            throw err;
          }

          // ── B-008: Server-side price recomputation ────────────────────────────────
          const calcInput: CalculateOrderInput = {
            items: body.items.map((item) => ({
              id: item.id,
              menu_item_id: item.menu_item_id,
              variant_id: item.variant_id ?? null,
              qty: item.qty,
              unit_price_pkr: item.unit_price_pkr, // hint only
              modifiers: item.modifiers.map((m) => ({
                modifier_id: m.modifier_id,
                qty: m.qty,
                unit_price_pkr: m.unit_price_pkr, // hint only
              })),
              special_instructions: item.special_instructions ?? null,
            })),
            order_type: body.order_type,
            platform_pricing: body.platform_pricing,
            discount_pct: body.discount_pct,
          };

          const computed = await calculateOrder(calcInput, {
            outlet_id: body.outlet_id,
            menu_version_id: body.menu_version_id,
            tenant_id: tenantId,
            db: db as unknown as {
              execute: (
                q: unknown,
              ) => Promise<{ rows: Record<string, unknown>[] }>;
            },
          });

          // Log divergence between client-supplied hint fields and server values
          logFraudDivergenceIfNeeded(
            "gst_pct",
            body.gst_pct,
            computed.gst_pct,
            body.id,
          );
          logFraudDivergenceIfNeeded(
            "service_charge_pct",
            body.service_charge_pct,
            computed.service_charge_pct,
            body.id,
          );

          if (computed.requires_override) {
            logger.warn(
              { orderId: body.id },
              "[anti-fraud] Order requires manager override for discount level",
            );
          }

          // ── Persist with SERVER-COMPUTED totals (never the client-sent values) ────
          const discountPctStored =
            computed.subtotal_pkr > 0
              ? ((computed.discount_pkr / computed.subtotal_pkr) * 100).toFixed(
                  2,
                )
              : "0";

          await db.execute(sql`
          INSERT INTO orders (
            id, local_order_id, tenant_id, outlet_id, business_day_id, register_id,
            bill_number, plt_number, order_type, status,
            table_id, section_id, cashier_user_id, waiter_user_id, customer_id,
            menu_version_id, platform_pricing,
            subtotal_pkr, discount_pkr, discount_pct,
            gst_pct, gst_pkr, service_charge_pct, service_charge_pkr, total_pkr,
            remarks, device_id, hlc_timestamp, client_now
          ) VALUES (
            ${body.id}, ${body.local_order_id ?? null}, ${tenantId}, ${body.outlet_id}, ${body.business_day_id}, ${body.register_id},
            0, '',
            ${body.order_type}, 'open',
            ${body.table_id ?? null}, ${null},
            ${userId}, ${body.waiter_user_id ?? null}, ${body.customer_id ?? null},
            ${body.menu_version_id}, ${body.platform_pricing},
            ${computed.subtotal_pkr}, ${computed.discount_pkr}, ${discountPctStored},
            ${computed.gst_pct}, ${computed.gst_pkr},
            ${computed.service_charge_pct}, ${computed.service_charge_pkr},
            ${computed.total_pkr},
            ${body.remarks ?? null},
            ${(request.authUser as any).deviceId ?? null},
            ${body.hlc_timestamp}, ${body.client_now}
          )
        `);

          // Persist line items and modifiers using server-computed prices
          for (const lineItem of computed.line_items) {
            const inputItem = body.items.find((i) => i.id === lineItem.id);
            await db.execute(sql`
            INSERT INTO order_items (
              id, tenant_id, outlet_id, order_id,
              menu_item_id, variant_id, name, qty, unit_price_pkr,
              discount_pkr, line_total_pkr, special_instructions, hlc_timestamp
            ) VALUES (
              ${lineItem.id}, ${tenantId}, ${body.outlet_id}, ${body.id},
              ${lineItem.menu_item_id}, ${lineItem.variant_id ?? null}, ${lineItem.name},
              ${lineItem.qty}, ${lineItem.unit_price_pkr},
              ${"0"}, ${lineItem.line_total_pkr},
              ${inputItem?.special_instructions ?? null}, ${body.hlc_timestamp}
            )
          `);

            for (const mod of lineItem.modifiers) {
              await db.execute(sql`
              INSERT INTO order_item_modifiers (
                id, tenant_id, order_item_id, modifier_id, name, qty, unit_price_pkr
              ) VALUES (
                ${randomUUID()}, ${tenantId}, ${lineItem.id},
                ${mod.modifier_id}, ${mod.name}, ${mod.qty}, ${mod.unit_price_pkr}
              )
            `);
            }
          }

          const result = await db.execute(
            sql`SELECT * FROM orders WHERE id = ${body.id}`,
          );
          reply.code(201);
          // Echo server-computed totals so the client can sync its local state
          return {
            ...result.rows[0],
            _computed: {
              subtotal_pkr: computed.subtotal_pkr,
              discount_pkr: computed.discount_pkr,
              gst_pct: computed.gst_pct,
              gst_pkr: computed.gst_pkr,
              service_charge_pct: computed.service_charge_pct,
              service_charge_pkr: computed.service_charge_pkr,
              total_pkr: computed.total_pkr,
              requires_override: computed.requires_override,
            },
          };
        },
      ),
    );
  });

  // ── GET /api/v1/orders/voids/pending-approval ──────────────────────────────
  // Returns void requests that are pending manager approval.
  // Must be registered BEFORE /:id so Fastify's static route wins.
  fastify.get("/voids/pending-approval", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;

    return withTenant(
      tenantId,
      userId,
      roleKeys[0] ?? "cashier",
      outletScope,
      async (db) => {
        const rows = await db.execute(sql`
          SELECT
            v.id,
            v.order_id,
            v.void_type,
            v.amount_pkr,
            v.reason,
            v.requested_by,
            v.occurred_at,
            o.bill_number,
            o.total_pkr,
            o.order_type,
            u.full_name AS requested_by_name
          FROM voids v
          JOIN orders o ON o.id = v.order_id AND o.tenant_id = ${tenantId}
          LEFT JOIN users u ON u.id = v.requested_by
          WHERE v.tenant_id = ${tenantId}
            AND v.status = 'pending'
          ORDER BY v.occurred_at DESC
          LIMIT 50
        `);
        return { data: rows.rows };
      },
    );
  });

  // ── POST /api/v1/orders/voids/:id/approve ────────────────────────────────
  fastify.post("/voids/:id/approve", async (request: FastifyRequest, reply) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params;
    const approverRoles = new Set(["owner", "admin", "outlet_manager", "manager"]);
    if (!roleKeys.some((role) => approverRoles.has(role))) {
      return reply.code(403).send({ error: "A manager role is required to approve a void request." });
    }

    return withTenant(tenantId, userId, roleKeys[0] ?? "manager", outletScope, async (db) => {
      // Lock the pending request so concurrent approvals cannot reverse payments twice.
      const voidReq = await db.execute(sql`
        SELECT * FROM voids
        WHERE id = ${id} AND tenant_id = ${tenantId} AND status = 'pending'
        LIMIT 1
        FOR UPDATE
      `);
      if (voidReq.rows.length === 0) return reply.code(404).send({ error: "Pending void request not found" });
      const reqRow = voidReq.rows[0] as any;

      // A requester must never approve their own destructive action.
      if (reqRow.requested_by === userId) {
        return reply.code(403).send({ error: "A different manager must approve this void request." });
      }

      // Update order to voided only if it has not already been voided.
      const voidResult = await db.execute(sql`
        UPDATE orders
        SET status = 'voided', updated_at = now(), deleted_at = now(),
            deleted_by = ${userId}, deleted_reason = ${reqRow.reason}
        WHERE id = ${reqRow.order_id} AND tenant_id = ${tenantId}
          AND status <> 'voided'
      `);
      if ((voidResult as any).rowCount !== 1) {
        return reply.code(409).send({ error: "Order is no longer eligible for void approval." });
      }

      // The row lock plus pending-state predicate makes this transition single-use.
      const approvalUpdate = await db.execute(sql`
        UPDATE voids
        SET status = 'approved', approved_by = ${userId}
        WHERE id = ${id} AND tenant_id = ${tenantId} AND status = 'pending'
      `);
      if ((approvalUpdate as any).rowCount !== 1) {
        // Throw so withTenant rolls back the preceding order update.
        throw Object.assign(new Error("Void request has already been processed."), {
          statusCode: 409,
        });
      }

      // Reverse payments
      const payments = await db.execute(sql`SELECT * FROM payments WHERE order_id = ${reqRow.order_id} AND tenant_id = ${tenantId} AND is_voided = FALSE`);
      for (const p of payments.rows) {
        await db.execute(sql`
          INSERT INTO payments (id, tenant_id, outlet_id, business_day_id, register_id, order_id, payment_method, amount_pkr, status, is_voided, is_reversal, reversal_of_payment_id)
          VALUES (${randomUUID()}, ${tenantId}, ${p.outlet_id}, ${p.business_day_id}, ${p.register_id}, ${reqRow.order_id}, ${p.payment_method}, -${p.amount_pkr}, 'completed', FALSE, TRUE, ${p.id})
        `);
        await db.execute(sql`UPDATE payments SET is_voided = TRUE, voided_at = now(), voided_by = ${userId}, void_reason = 'order void approved' WHERE id = ${p.id} AND tenant_id = ${tenantId}`);
      }

      const io = (fastify as any).io;
      if (io) {
        io.to(`ns:tenant:${tenantId}`).emit("order:voided", {
          order_id: reqRow.order_id,
          tenant_id: tenantId,
          voided_by: userId,
          void_reason: reqRow.reason,
        });
      }

      return { success: true };
    });
  });

  // ── POST /api/v1/orders/voids/:id/reject ─────────────────────────────────
  fastify.post("/voids/:id/reject", async (request: FastifyRequest, reply) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params;
    
    return withTenant(tenantId, userId, roleKeys[0] ?? "manager", outletScope, async (db) => {
      const res = await db.execute(sql`
        UPDATE voids SET status = 'rejected', approved_by = ${userId} WHERE id = ${id} AND tenant_id = ${tenantId} AND status = 'pending'
      `);
      if ((res as any).rowCount !== 1) return reply.code(404).send({ error: "Pending void request not found" });
      return { success: true };
    });
  });

  // ── GET /api/v1/orders/:id ──────────────────────────────────────────────────
  fastify.get("/:id", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params;

    return withTenant(
      tenantId,
      userId,
      roleKeys[0] ?? "cashier",
      outletScope,
      async (db) => {
        // B-007: RLS on the connection already filters by tenant; the explicit
        // tenant_id check here is belt-and-braces defence in depth.
        const order = await db.execute(sql`
        SELECT o.*, ft.name as table_name
        FROM orders o
        LEFT JOIN floor_tables ft
          ON ft.id = o.table_id
          AND ft.tenant_id = o.tenant_id
          AND ft.outlet_id = o.outlet_id
        WHERE o.id = ${id} AND o.tenant_id = ${tenantId}
      `);
        if (!order.rows[0]) return null;

        const items = await db.execute(sql`
        SELECT oi.*, json_agg(oim.*) FILTER (WHERE oim.id IS NOT NULL) as modifiers
        FROM order_items oi
        LEFT JOIN order_item_modifiers oim ON oi.id = oim.order_item_id
        WHERE oi.order_id = ${id}
        GROUP BY oi.id
      `);

        return { ...order.rows[0], items: items.rows };
      },
    );
  });

  // ── PATCH /api/v1/orders/:id (B-007) ───────────────────────────────────────
  fastify.patch("/:id", async (request: FastifyRequest, reply) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params;
    const body = UpdateOrderSchema.parse(request.body);

    return withTenant(
      tenantId,
      userId,
      roleKeys[0] ?? "cashier",
      outletScope,
      async (db) => {
        // B-007: AND tenant_id = ${tenantId} prevents cross-tenant updates.
        const ffMode = (
          process.env["FF_OPTIMISTIC_CONCURRENCY"] ??
          process.env["ff_optimistic_concurrency"] ??
          "compatibility"
        ).toLowerCase();
        const strict = ffMode === "strict" || ffMode === "on" || ffMode === "true";
        if (strict && body.expected_version === undefined) {
          return reply.code(409).send({
            error: {
              code: "EXPECTED_VERSION_REQUIRED",
              message: "expected_version is required when optimistic concurrency is strict.",
            },
          });
        }

        const result = await db.execute(
          body.expected_version !== undefined
            ? sql`
              UPDATE orders SET
                status = COALESCE(${body.status ?? null}, status),
                remarks = COALESCE(${body.remarks ?? null}, remarks),
                waiter_user_id = COALESCE(${body.waiter_user_id ?? null}, waiter_user_id),
                table_id = COALESCE(${body.table_id ?? null}, table_id),
                version = version + 1,
                updated_at = now()
              WHERE id = ${id}
                AND tenant_id = ${tenantId}
                AND version = ${body.expected_version}
            `
            : sql`
              UPDATE orders SET
                status = COALESCE(${body.status ?? null}, status),
                remarks = COALESCE(${body.remarks ?? null}, remarks),
                waiter_user_id = COALESCE(${body.waiter_user_id ?? null}, waiter_user_id),
                table_id = COALESCE(${body.table_id ?? null}, table_id),
                version = version + 1,
                updated_at = now()
              WHERE id = ${id} AND tenant_id = ${tenantId}
            `,
        );
        if ((result as any).rowCount !== 1) {
          if (body.expected_version !== undefined) {
            return reply.code(409).send({
              error: {
                code: "ORDER_VERSION_CONFLICT",
                message: "Order has been modified by another session.",
              },
            });
          }
          notFoundOrForbidden();
        }
        const row = await db.execute(
          sql`SELECT * FROM orders WHERE id = ${id} AND tenant_id = ${tenantId}`,
        );
        return row.rows[0];
      },
    );
  });

  // ── DELETE /api/v1/orders/:id — void (B-013) ─────────────────────────────
  //
  // B-013 requirements:
  //   1. Validate override_token JWT (purpose:'pin_override', permission_key
  //      must include 'order:void'). 403 if absent or invalid.
  //   2. Inside ONE transaction:
  //      a. Soft-delete the order (status='voided', deleted_at, deleted_by, deleted_reason).
  //      b. Insert voids row (using schema columns).
  //      c. Reverse all non-voided payments for this order.
  //      d. Enqueue fbr-cancel if a submitted fiscal_invoice exists.
  //      e. Insert audit_logs row.
  //   3. Emit order:voided WebSocket event.
  fastify.delete("/:id", async (request: FastifyRequest, reply) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params;
    const bodyRaw = (request as any).body ?? {};
    const { reason, override_token, elevation_token } = bodyRaw;

    const elevationFfOn = isElevationTokenV2Enabled();
    const hasEl =
      typeof elevation_token === "string" && elevation_token.length > 0;
    const hasOv =
      typeof override_token === "string" && override_token.length > 0;

    if (!elevationFfOn && hasEl) {
      return reply.code(403).send({
        error: {
          code: "ELEVATION_TOKEN_DISABLED",
          message:
            "Elevation tokens are not enabled for this deployment (FF_ELEVATION_TOKEN_V2).",
        },
      });
    }

    if (elevationFfOn && hasEl && hasOv) {
      return reply.code(400).send({
        error: {
          code: "VOID_TOKEN_AMBIGUOUS",
          message: "Send either elevation_token or override_token, not both.",
        },
      });
    }

    const useElevation = elevationFfOn && hasEl;

    if (!useElevation && !hasOv) {
      return reply.code(403).send({
        error: {
          code: "OVERRIDE_TOKEN_REQUIRED",
          message:
            "An override_token or elevation_token with order:void permission is required to void an order.",
        },
      });
    }

    const overrideSecret =
      process.env["JWT_SECRET_OVERRIDE"] ??
      process.env["JWT_SECRET_DASHBOARD"] ??
      process.env["JWT_SECRET"];

    if (!overrideSecret) {
      logger.error("No override JWT secret configured");
      return reply.code(500).send({
        error: { code: "SERVER_ERROR", message: "Server misconfiguration." },
      });
    }

    let tokenJti: string;

    if (useElevation) {
      try {
        const ev = verifyElevationToken(elevation_token as string);
        tokenJti = ev.jti;
        if (!ev.permission_key.includes("order:void")) {
          return reply.code(403).send({
            error: {
              code: "ELEVATION_TOKEN_MISSING_PERMISSION",
              message: "Elevation token must grant order:void.",
            },
          });
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        return reply.code(403).send({
          error: {
            code: "ELEVATION_TOKEN_INVALID",
            message: `Elevation token invalid: ${msg}`,
          },
        });
      }
    } else {
      let tokenPayload: Record<string, unknown>;
      try {
        tokenPayload = jwt.verify(override_token as string, overrideSecret, {
          algorithms: ["HS256"],
          issuer: "dine-os",
        }) as Record<string, unknown>;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        return reply.code(403).send({
          error: {
            code: "OVERRIDE_TOKEN_INVALID",
            message: `Override token invalid: ${msg}`,
          },
        });
      }

      if (tokenPayload["purpose"] !== "pin_override") {
        return reply.code(403).send({
          error: {
            code: "OVERRIDE_TOKEN_WRONG_PURPOSE",
            message: "Token purpose must be 'pin_override'.",
          },
        });
      }

      const permKey = tokenPayload["permission_key"] as string | undefined;
      if (!permKey || !permKey.includes("order:void")) {
        return reply.code(403).send({
          error: {
            code: "OVERRIDE_TOKEN_MISSING_PERMISSION",
            message:
              "Override token must include 'order:void' in permission_key.",
          },
        });
      }

      const j = tokenPayload["jti"] as string | undefined;
      if (!j) {
        return reply.code(403).send({
          error: {
            code: "OVERRIDE_TOKEN_INVALID",
            message: "Override token missing jti.",
          },
        });
      }
      tokenJti = j;
    }

    const pinOverrideId = tokenJti;

    function voidTokenErr(code: string, message: string, status: number): never {
      const err = new Error(message) as FastifyError;
      err.statusCode = status;
      err.code = code;
      throw err;
    }

    // ── Step 2: Execute everything in ONE transaction ─────────────────────────
    return withTenant(
      tenantId,
      userId,
      roleKeys[0] ?? "cashier",
      outletScope,
      async (db) => {
        const logRows = await db.execute(sql`
          SELECT *
            FROM pin_override_logs
           WHERE tenant_id = ${tenantId}
             AND (
               override_token_jti = ${tokenJti}
               OR elevation_token_jti = ${tokenJti}
             )
           LIMIT 1
        `);
        const pinRow = logRows.rows[0] as
          | {
              id: string;
              outlet_id: string;
              requested_by_user_id: string;
              approved_by_user_id: string;
              used_at: string | null;
              expires_at: string;
              override_token_jti: string;
              elevation_token_jti: string | null;
            }
          | undefined;

        if (!pinRow) {
          voidTokenErr(
            "OVERRIDE_TOKEN_NOT_FOUND",
            "No matching pin override record for this token.",
            403,
          );
        }

        if (pinRow.used_at !== null) {
          voidTokenErr(
            "OVERRIDE_TOKEN_USED",
            "Override or elevation token has already been used.",
            410,
          );
        }

        if (new Date(pinRow.expires_at) < new Date()) {
          voidTokenErr(
            "OVERRIDE_TOKEN_EXPIRED",
            "Override or elevation token has expired.",
            410,
          );
        }

        if (isSelfApprovalGuardEnabled()) {
          if (
            pinRow.requested_by_user_id === pinRow.approved_by_user_id
          ) {
            await emitSelfApprovalBlockedAudit(request, {
              tenantId,
              userId,
              outletId: pinRow.outlet_id,
              resourceType: "order",
              resourceId: id,
              metadata: {
                pin_override_log_id: pinRow.id,
                requested_by: pinRow.requested_by_user_id,
                approved_by: pinRow.approved_by_user_id,
              },
            });
            await routeAuditorPriorityFlags({
              tenantId,
              action: "self_approval_blocked",
              module: "rbac",
              resourceId: id,
              metadata: { pin_override_log_id: pinRow.id },
            });
            voidTokenErr(
              "SELF_APPROVAL_FORBIDDEN",
              "Requester and approver for this override must differ.",
              403,
            );
          }
        }

        if (useElevation) {
          if (
            !pinRow.elevation_token_jti ||
            pinRow.elevation_token_jti !== tokenJti
          ) {
            voidTokenErr(
              "ELEVATION_TOKEN_MISMATCH",
              "This pin override row does not match the elevation token.",
              403,
            );
          }
        } else if (pinRow.override_token_jti !== tokenJti) {
          voidTokenErr(
            "OVERRIDE_TOKEN_MISMATCH",
            "Pin override row does not match override token jti.",
            403,
          );
        }

        const requestedByVoid = pinRow.requested_by_user_id;
        const approvedByVoid = pinRow.approved_by_user_id;

        // ── 2a. Fetch the current order state (needed for audit before_state) ──
        const orderFetch = await db.execute(sql`
          SELECT * FROM orders
          WHERE id = ${id} AND tenant_id = ${tenantId}
          LIMIT 1
        `);
        if (orderFetch.rows.length === 0) notFoundOrForbidden();
        const beforeOrder = orderFetch.rows[0] as Record<string, unknown>;

        const nonPendingItems = await db.execute(sql`
          SELECT id
          FROM order_items
          WHERE order_id = ${id}
            AND tenant_id = ${tenantId}
            AND kitchen_status <> 'pending'
          LIMIT 1
        `);
        if (nonPendingItems.rows.length > 0) {
          return reply.code(409).send({
            error: {
              code: "VOID_NOT_ALLOWED_POST_KITCHEN",
              message: "Order contains post-kitchen items and cannot be voided.",
            },
          });
        }

        // ── 2a. Void the order ────────────────────────────────────────────────
        const voidResult = await db.execute(sql`
          UPDATE orders
          SET status = 'voided',
              deleted_at = now(),
              deleted_by = ${userId},
              deleted_reason = ${reason ?? null},
              updated_at = now()
          WHERE id = ${id} AND tenant_id = ${tenantId}
        `);
        if ((voidResult as any).rowCount !== 1) notFoundOrForbidden();

        // ── 2b. Insert voids row (using actual schema columns from discounts-voids.ts) ──
        // Schema columns: id, tenant_id, outlet_id, order_id, order_item_id,
        //   void_type, amount_pkr, reason, requested_by, approved_by,
        //   pin_override_id, status, occurred_at, hlc_timestamp, sync_status
        const outletId = beforeOrder["outlet_id"] as string | null;
        await db.execute(sql`
          INSERT INTO voids (
            id, tenant_id, outlet_id, order_id,
            void_type, amount_pkr, reason,
            requested_by, approved_by, pin_override_id,
            status, occurred_at, hlc_timestamp, sync_status
          ) VALUES (
            ${randomUUID()},
            ${tenantId},
            ${outletId ?? null},
            ${id},
            'order',
            ${(beforeOrder["total_pkr"] as string | null) ?? "0"},
            ${reason ?? "void"},
            ${requestedByVoid},
            ${approvedByVoid},
            ${pinOverrideId ?? null},
            'approved',
            now(),
            ${new Date().toISOString()},
            'pending'
          )
        `);

        // ── 2c. Reverse payments ───────────────────────────────────────────────
        // Fetch all non-voided payments for this order.
        const paymentsResult = await db.execute(sql`
          SELECT id, tenant_id, outlet_id, business_day_id,
                 method, amount_pkr, device_id, created_by
          FROM payments
          WHERE order_id = ${id}
            AND tenant_id = ${tenantId}
            AND is_voided = FALSE
        `);

        for (const pmt of paymentsResult.rows as Record<string, unknown>[]) {
          const originalId = pmt["id"] as string;
          const originalAmt = Number(pmt["amount_pkr"] ?? 0);
          const reversalAmt = (-originalAmt).toFixed(2);

          // Insert reversal payment row.
          // Note: reversal columns (is_reversal, reversal_of_payment_id) are added
          // as SQL literals since they may not yet be in the Drizzle schema object;
          // the physical columns are guaranteed by the B-013 migration.
          await db.execute(sql`
            INSERT INTO payments (
              id, tenant_id, outlet_id, order_id, business_day_id,
              method, amount_pkr, created_by, device_id,
              hlc_timestamp, is_voided, is_reversal, reversal_of_payment_id
            ) VALUES (
              ${randomUUID()},
              ${pmt["tenant_id"] as string},
              ${pmt["outlet_id"] as string},
              ${id},
              ${pmt["business_day_id"] as string},
              ${pmt["method"] as string},
              ${reversalAmt},
              ${userId},
              ${pmt["device_id"] as string},
              ${new Date().toISOString()},
              FALSE,
              TRUE,
              ${originalId}
            )
          `);

          // Mark original payment as voided.
          await db.execute(sql`
            UPDATE payments
            SET is_voided = TRUE,
                voided_at = now(),
                voided_by = ${userId},
                void_reason = ${reason ?? "order voided"}
            WHERE id = ${originalId}
              AND tenant_id = ${tenantId}
          `);
        }

        // ── 2d. Insert void_logs row (MISSING_FEATURES_REGISTER §8) ────────────
        const voidItems = await db.execute(sql`
          SELECT id, name, qty, unit_price_pkr, line_total_pkr
          FROM order_items
          WHERE order_id = ${id} AND tenant_id = ${tenantId}
        `);
        await db.execute(sql`
          INSERT INTO void_logs (id, tenant_id, outlet_id, order_id, actor_id, items_json, reason, occurred_at)
          VALUES (
            ${randomUUID()}, ${tenantId}, ${outletId ?? null}, ${id}, ${userId},
            ${JSON.stringify(voidItems.rows)}, ${reason ?? "void"}, now()
          )
        `);

        // ── 2e. Cancel FBR invoice if submitted ────────────────────────────────
        const fiscalRow = await db.execute(sql`
          SELECT id FROM fiscal_invoices
          WHERE order_id = ${id}
            AND tenant_id = ${tenantId}
            AND status = 'submitted'
          LIMIT 1
        `);

        if (fiscalRow.rows.length > 0) {
          const fiscalInvoiceId = (
            fiscalRow.rows[0] as Record<string, unknown>
          )["id"] as string;
          await fbrQueue.add("fbr-cancel", {
            fiscal_invoice_id: fiscalInvoiceId,
            tenant_id: tenantId,
            outlet_id: outletId ?? "",
            order_id: id,
          });
        }

        // ── 2f. Audit log (transactional — rolls back with order void) ────────
        await auditWrite(db, {
          tenant_id: tenantId,
          actor_type: "user",
          actor_id: userId,
          outlet_id: outletId ?? undefined,
          module: "orders",
          action: "order:voided",
          resource_type: "order",
          resource_id: id,
          before_state: beforeOrder as Record<string, unknown>,
          after_state: {
            status: "voided",
            deleted_by: userId,
            deleted_reason: reason ?? null,
          },
          pin_override_id: pinOverrideId ?? undefined,
        });

        await db.execute(sql`
          UPDATE pin_override_logs
             SET used_at = now()
           WHERE id = ${pinRow.id}
             AND tenant_id = ${tenantId}
             AND used_at IS NULL
        `);

        // ── Step 3: Emit WebSocket event ──────────────────────────────────────
        const io = (fastify as any).io;
        if (io) {
          io.to(`ns:tenant:${tenantId}`).emit("order:voided", {
            order_id: id,
            tenant_id: tenantId,
            voided_by: userId,
            reason: reason ?? null,
          });
        }

        return { success: true };
      },
    );
  });

  // ── POST /api/v1/orders/:id/items ───────────────────────────────────────────
  fastify.post("/:id/items", async (request: FastifyRequest, reply) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params;
    const body = AddOrderItemSchema.parse(request.body);

    return withTenant(
      tenantId,
      userId,
      roleKeys[0] ?? "cashier",
      outletScope,
      async (db) => {
        // B-007: Verify the parent order belongs to this tenant before adding items.
        const orderCheck = await db.execute(sql`
        SELECT id FROM orders WHERE id = ${id} AND tenant_id = ${tenantId} LIMIT 1
      `);
        if (orderCheck.rows.length === 0) notFoundOrForbidden();

        await db.execute(sql`
        INSERT INTO order_items (id, order_id, menu_item_id, variant_id, quantity, unit_price_pkr, hlc_timestamp)
        VALUES (${body.id}, ${id}, ${body.menu_item_id}, ${body.variant_id ?? null}, ${body.qty}, ${body.unit_price_pkr}, now()::text)
      `);
        reply.code(201);
        return { success: true };
      },
    );
  });

  // ── DELETE /api/v1/orders/:id/items/:item_id (B-007) ───────────────────────
  fastify.delete("/:id/items/:item_id", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id, item_id } = (request as any).params;

    return withTenant(
      tenantId,
      userId,
      roleKeys[0] ?? "cashier",
      outletScope,
      async (db) => {
        // B-007: Join through the parent order to enforce the tenant boundary.
        const result = await db.execute(sql`
        DELETE FROM order_items
        WHERE id = ${item_id}
          AND order_id = ${id}
          AND EXISTS (
            SELECT 1 FROM orders o
            WHERE o.id = ${id} AND o.tenant_id = ${tenantId}
          )
      `);
        if ((result as any).rowCount !== 1) notFoundOrForbidden();
        return { success: true };
      },
    );
  });

  // ── POST /api/v1/orders/:id/hold (B-007) ───────────────────────────────────
  fastify.post("/:id/hold", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params;
    const { reason } = (request as any).body ?? {};

    return withTenant(
      tenantId,
      userId,
      roleKeys[0] ?? "cashier",
      outletScope,
      async (db) => {
        const result = await db.execute(sql`
        UPDATE orders SET status = 'on_hold', updated_at = now()
        WHERE id = ${id} AND tenant_id = ${tenantId}
      `);
        if ((result as any).rowCount !== 1) notFoundOrForbidden();

        await db.execute(sql`
        INSERT INTO hold_orders (id, tenant_id, order_id, held_by, reason)
        VALUES (${randomUUID()}, ${tenantId}, ${id}, ${userId}, ${reason ?? null})
      `);
        return { success: true };
      },
    );
  });

  // ── POST /api/v1/orders/:id/release (B-007) ────────────────────────────────
  fastify.post("/:id/release", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params;

    return withTenant(
      tenantId,
      userId,
      roleKeys[0] ?? "cashier",
      outletScope,
      async (db) => {
        const result = await db.execute(sql`
        UPDATE orders SET status = 'open', updated_at = now()
        WHERE id = ${id} AND tenant_id = ${tenantId}
      `);
        if ((result as any).rowCount !== 1) notFoundOrForbidden();
        return { success: true };
      },
    );
  });

  // ── POST /api/v1/orders/:id/discount ───────────────────────────────────────
  fastify.post("/:id/discount", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params;
    const body = ApplyDiscountSchema.parse(request.body);

    return withTenant(
      tenantId,
      userId,
      roleKeys[0] ?? "cashier",
      outletScope,
      async (db) => {
        // B-007: Verify parent order belongs to this tenant before inserting discount.
        const orderCheck = await db.execute(sql`
        SELECT id FROM orders WHERE id = ${id} AND tenant_id = ${tenantId} LIMIT 1
      `);
        if (orderCheck.rows.length === 0) notFoundOrForbidden();

        await db.execute(sql`
        INSERT INTO order_discounts (id, tenant_id, order_id, discount_type, value, applied_by, reason)
        VALUES (${randomUUID()}, ${tenantId}, ${id}, ${body.discount_type}, ${body.value}, ${userId}, ${body.reason ?? null})
      `);
        return { success: true };
      },
    );
  });

  // ─── POST /api/v1/orders/:id/payments ─────────────────────────────────────────────
  // B-014: correct payment status transitions (partially_paid / paid / OVERPAYMENT)
  // B-011: honour X-Idempotency-Key header
  fastify.post("/:id/payments", async (request, reply) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params;
    const body = CreatePaymentSchema.parse(request.body);

    return withIdempotency(request as FastifyRequest, reply, async () =>
      withTenant(
        tenantId,
        userId,
        roleKeys[0] ?? "cashier",
        outletScope,
        async (db) => {
          // B-007: fetch order scoped to this tenant
          const orderRow = await db.execute(sql`
          SELECT outlet_id, business_day_id, device_id, total_pkr, status
          FROM orders WHERE id = ${id} AND tenant_id = ${tenantId}
        `);
          if (orderRow.rows.length === 0) notFoundOrForbidden();

          const {
            outlet_id: outletId,
            business_day_id: bdId,
            device_id: devId,
            total_pkr: orderTotalStr,
          } = orderRow.rows[0] as Record<string, unknown>;
          const orderTotalPkr = Number(orderTotalStr ?? 0);

          // Insert the payment
          await db.execute(sql`
          INSERT INTO payments (
            id, tenant_id, outlet_id, order_id, business_day_id,
            method, amount_pkr, created_by, device_id, hlc_timestamp
          ) VALUES (
            ${body.id}, ${tenantId}, ${outletId}, ${id}, ${bdId},
            ${body.method}, ${body.amount}, ${userId}, ${devId}, ${body.hlc_timestamp}
          )
        `);

          // ── B-014: Sum all non-voided payments for this order ───────────────────────
          const sumRow = await db.execute(sql`
          SELECT COALESCE(SUM(amount_pkr), 0) AS total_paid_pkr
          FROM payments
          WHERE order_id = ${id} AND is_voided = FALSE
        `);
          const totalPaidPkr = Number(
            (sumRow.rows[0] as any)?.total_paid_pkr ?? 0,
          );
          const totalPaidPaisa = Math.round(totalPaidPkr * 100);
          const orderTotalPaisa = Math.round(orderTotalPkr * 100);

          if (totalPaidPaisa > orderTotalPaisa) {
            // Overpayment: return 422; payment row already inserted, caller must void it
            reply.code(422);
            return {
              error: {
                code: "OVERPAYMENT",
                message: `Total paid (${totalPaidPkr} PKR) exceeds order total (${orderTotalPkr} PKR)`,
                total_paid_pkr: totalPaidPkr,
                order_total_pkr: orderTotalPkr,
                overage_pkr: parseFloat(
                  ((totalPaidPaisa - orderTotalPaisa) / 100).toFixed(2),
                ),
              },
            };
          }

          const newStatus: "partially_paid" | "paid" =
            totalPaidPaisa < orderTotalPaisa ? "partially_paid" : "paid";

          await db.execute(sql`
          UPDATE orders
          SET status = ${newStatus}, paid_pkr = ${totalPaidPkr}, updated_at = now()
          WHERE id = ${id} AND tenant_id = ${tenantId}
        `);

          // B-019: Fire background jobs only on full payment
          if (newStatus === "paid" && outletId) {
            await inventoryQueue.add("deduct", {
              tenant_id: tenantId,
              outlet_id: outletId,
              order_id: id,
            });

            // ── B-019: Resolve active tax adapters for this outlet ──────────
            // Fetch outlet province + per-outlet authority overrides to
            // determine which authorities (FBR, PRA, SRB, …) are enabled.
            const outletRow = await db.execute(sql`
              SELECT o.province,
                     cs.fbr_enabled,
                     cs.pra_enabled,
                     array_agg(ota.authority_code)
                       FILTER (WHERE ota.is_enabled = TRUE) AS enabled_authority_codes
              FROM outlets o
              LEFT JOIN client_settings cs ON cs.client_id = o.tenant_id
              LEFT JOIN outlet_tax_authorities ota
                     ON ota.outlet_id = o.id AND ota.tenant_id = o.tenant_id
              WHERE o.id = ${outletId} AND o.tenant_id = ${tenantId}
              GROUP BY o.province, cs.fbr_enabled, cs.pra_enabled
              LIMIT 1
            `);

            const outletMeta = outletRow.rows[0] as
              | Record<string, unknown>
              | undefined;
            const province =
              (outletMeta?.province as string | null) ?? "Islamabad";

            // Build the feature-flag set from client_settings booleans
            const enabledFlags = new Set<string>();
            if (outletMeta?.fbr_enabled) enabledFlags.add("fbr_compliance");
            if (outletMeta?.pra_enabled) enabledFlags.add("pra_compliance");

            // authority_code overrides explicitly configured for this outlet
            const rawOverrides = outletMeta?.enabled_authority_codes;
            const authorityOverride: AuthorityCode[] | undefined =
              Array.isArray(rawOverrides) &&
              rawOverrides.length > 0 &&
              rawOverrides[0] !== null
                ? (rawOverrides as AuthorityCode[])
                : undefined;

            // If no explicit flags are set, fall back to FBR as a safety net
            if (enabledFlags.size === 0 && !authorityOverride) {
              enabledFlags.add("fbr_compliance");
            }

            const adapters = resolveAdapters(
              province,
              enabledFlags,
              authorityOverride,
            );

            // Fetch the full order payload needed by buildFbrPayload
            const fullOrderRow = await db.execute(sql`
              SELECT
                o.id, o.plt_number AS plt_ref_no,
                to_char(o.created_at AT TIME ZONE 'Asia/Karachi', 'YYYY-MM-DD') AS created_at_pkt,
                out.province AS outlet_province,
                COALESCE(out.ntn_override, c.ntn, '')  AS seller_ntn,
                COALESCE(out.strn_override, c.strn, '') AS seller_strn,
                c.display_name AS seller_name,
                out.address_line1 AS seller_address,
                o.total_pkr,
                o.gst_pkr AS total_tax_pkr
              FROM orders o
              JOIN outlets out ON out.id = o.outlet_id
              JOIN clients c   ON c.id  = o.tenant_id
              WHERE o.id = ${id} AND o.tenant_id = ${tenantId}
              LIMIT 1
            `);

            const fo = fullOrderRow.rows[0] as
              | Record<string, unknown>
              | undefined;

            const itemsRow = await db.execute(sql`
              SELECT
                oi.name AS menu_item_name,
                oi.qty::float AS qty,
                oi.unit_price_pkr::float AS unit_price_pkr,
                COALESCE(oi.discount_pkr, 0)::float AS line_discount_pkr,
                COALESCE(o.gst_pct, 0)::float AS gst_pct,
                0 AS service_charge_pkr
              FROM order_items oi
              JOIN orders o ON o.id = oi.order_id
              WHERE oi.order_id = ${id} AND oi.tenant_id = ${tenantId}
                AND oi.voided_at IS NULL
            `);

            const paidOrder: PaidOrder = {
              id: (fo?.id as string) ?? id,
              plt_ref_no: (fo?.plt_ref_no as string) ?? "",
              created_at_pkt:
                (fo?.created_at_pkt as string) ??
                new Date().toISOString().slice(0, 10),
              outlet_province: (fo?.outlet_province as string) ?? province,
              seller_ntn: (fo?.seller_ntn as string) ?? "",
              seller_strn: (fo?.seller_strn as string) ?? undefined,
              seller_name: (fo?.seller_name as string) ?? "",
              seller_address: (fo?.seller_address as string) ?? "",
              items: (itemsRow.rows as Record<string, unknown>[]).map(
                (item) => ({
                  menu_item_name: item["menu_item_name"] as string,
                  qty: Number(item["qty"] ?? 1),
                  unit_price_pkr: Number(item["unit_price_pkr"] ?? 0),
                  line_discount_pkr: Number(item["line_discount_pkr"] ?? 0),
                  gst_pct: Number(item["gst_pct"] ?? 0),
                  service_charge_pkr: Number(item["service_charge_pkr"] ?? 0),
                }),
              ),
              total_pkr: Number(fo?.total_pkr ?? totalPaidPkr),
              total_tax_pkr: Number(fo?.total_tax_pkr ?? 0),
              invoice_type: "Sale Invoice",
            };

            // Insert one fiscal_invoices row and enqueue one job per adapter
            if (adapters.length === 0) {
              // No adapter enabled — insert a single FBR row as before (safe fallback)
              const fiscalId = randomUUID();
              const payload = buildFbrPayload(paidOrder);
              await db.execute(sql`
                INSERT INTO fiscal_invoices (id, tenant_id, outlet_id, order_id, tax_authority, status, payload)
                VALUES (${fiscalId}, ${tenantId}, ${outletId}, ${id}, 'FBR', 'queued', ${JSON.stringify(payload)}::jsonb)
                ON CONFLICT (order_id) DO NOTHING
              `);
              await fbrQueue.add("fbr-submission", {
                fiscal_invoice_id: fiscalId,
                tenant_id: tenantId,
                outlet_id: outletId,
              });
            } else {
              for (const adapter of adapters) {
                const fiscalId = randomUUID();
                const payload = adapter.buildPayload(paidOrder, {
                  authority_code: adapter.code,
                  creds: {
                    authority_code: adapter.code,
                    registration_number: "",
                    api_key: "",
                    use_sandbox: process.env["NODE_ENV"] !== "production",
                  },
                });
                await db.execute(sql`
                  INSERT INTO fiscal_invoices (id, tenant_id, outlet_id, order_id, tax_authority, status, payload)
                  VALUES (${fiscalId}, ${tenantId}, ${outletId}, ${id}, ${adapter.code}, 'queued', ${JSON.stringify(payload)}::jsonb)
                  ON CONFLICT DO NOTHING
                `);
                await fbrQueue.add("fbr-submission", {
                  fiscal_invoice_id: fiscalId,
                  tenant_id: tenantId,
                  outlet_id: outletId,
                  authority_code: adapter.code,
                });
              }
            }
          }

          return reply.code(201).send({
            success: true,
            status: newStatus,
            total_paid_pkr: totalPaidPkr,
            order_total_pkr: orderTotalPkr,
            balance_pkr: parseFloat(
              ((orderTotalPaisa - totalPaidPaisa) / 100).toFixed(2),
            ),
          });
        },
      ),
    );
  });

  // ── GET /api/v1/orders/:id/status-history ──────────────────────────────────
  fastify.get("/:id/status-history", async (request) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params;

    return withTenant(
      tenantId,
      userId,
      roleKeys[0] ?? "cashier",
      outletScope,
      async (db) => {
        const rows = await db.execute(sql`
        SELECT osh.*, u.full_name as actor_name FROM order_status_history osh
        LEFT JOIN users u ON osh.changed_by = u.id
        WHERE osh.order_id = ${id} AND osh.tenant_id = ${tenantId}
        ORDER BY osh.occurred_at ASC
      `);
        return { data: rows.rows };
      },
    );
  });

  // ── GET /api/v1/orders/:id/audit-trail ─────────────────────────────────────
  fastify.get("/:id/audit-trail", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params;

    return withTenant(
      tenantId,
      userId,
      roleKeys[0] ?? "cashier",
      outletScope,
      async (db) => {
        const rows = await db.execute(sql`
        SELECT al.*, u.full_name as actor_name FROM audit_logs al
        LEFT JOIN users u ON al.actor_id = u.id
        WHERE al.resource_type = 'order'
          AND al.resource_id = ${id}
          AND al.tenant_id = ${tenantId}
        ORDER BY al.occurred_at ASC
      `);
        return { data: rows.rows };
      },
    );
  });

  // ── GET /api/v1/sale-returns ────────────────────────────────────────────────
  fastify.get("/sale-returns", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    return withTenant(
      tenantId,
      userId,
      roleKeys[0] ?? "cashier",
      outletScope,
      async (db) => {
        const rows = await db.execute(sql`
        SELECT * FROM sale_returns ORDER BY created_at DESC LIMIT 100
      `);
        return { data: rows.rows };
      },
    );
  });

  // ── GET /api/v1/bills/search ────────────────────────────────────────────────
  fastify.get("/bills/search", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { bill_number, phone, date } = (request as any).query;

    return withTenant(
      tenantId,
      userId,
      roleKeys[0] ?? "cashier",
      outletScope,
      async (db) => {
        const rows = await db.execute(sql`
        SELECT o.*, c.phone as customer_phone FROM orders o
        LEFT JOIN customers c ON o.customer_id = c.id
        WHERE 1=1
          ${bill_number ? sql`AND o.bill_number = ${bill_number}` : sql``}
          ${phone ? sql`AND c.phone = ${phone}` : sql``}
          ${date ? sql`AND DATE(o.created_at) = ${date}` : sql``}
        ORDER BY o.created_at DESC
        LIMIT 20
      `);
        return { data: rows.rows };
      },
    );
  });
}
