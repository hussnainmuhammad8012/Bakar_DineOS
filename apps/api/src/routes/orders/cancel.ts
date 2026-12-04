import type { FastifyPluginAsync } from "fastify";
import jwt from "jsonwebtoken";
import { randomUUID } from "crypto";
import { assertTenantContext, getPool } from "@pos/db/client";
import { verifyElevationToken } from "@pos/auth";
import { CancelOrderSchema } from "@pos/validators/api/cancel";
import { auditWrite } from "../../middleware/audit-write.ts";

type IngredientUsage = {
  inventory_item_id: string;
  qty: number;
};

export function isIndependentCancellationApproval(input: {
  actorId: string;
  tokenRequesterId: string;
  tokenApproverId: string;
  recordRequesterId: string;
  recordApproverId: string;
}): boolean {
  return Boolean(
    input.actorId &&
    input.tokenRequesterId &&
    input.tokenApproverId &&
    input.recordRequesterId &&
    input.recordApproverId &&
    input.actorId === input.tokenRequesterId &&
    input.tokenRequesterId === input.recordRequesterId &&
    input.tokenApproverId === input.recordApproverId &&
    input.tokenRequesterId !== input.tokenApproverId,
  );
}

async function resolveIngredientUsage(
  client: { query: (q: string, args?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }> },
  tenantId: string,
  menuItemId: string,
  variantId: string | null,
  itemQty: number,
): Promise<IngredientUsage[]> {
  let recipeId: string | null = null;
  if (variantId) {
    const vr = await client.query(`SELECT recipe_id FROM item_variants WHERE id = $1 LIMIT 1`, [variantId]);
    recipeId = (vr.rows[0]?.recipe_id as string | undefined) ?? null;
  }
  if (!recipeId) {
    const mr = await client.query(`SELECT recipe_id FROM menu_items WHERE id = $1 LIMIT 1`, [menuItemId]);
    recipeId = (mr.rows[0]?.recipe_id as string | undefined) ?? null;
  }
  if (!recipeId) return [];

  const info = await client.query(`SELECT yield_quantity FROM recipes WHERE id = $1 AND tenant_id = $2 LIMIT 1`, [recipeId, tenantId]);
  const yieldQty = Number(info.rows[0]?.yield_quantity ?? 1) || 1;
  const factor = itemQty / yieldQty;

  const ingredients = await client.query(
    `SELECT inventory_item_id, base_qty, waste_factor_pct
     FROM recipe_ingredients
     WHERE recipe_id = $1 AND tenant_id = $2`,
    [recipeId, tenantId],
  );

  return ingredients.rows.map((r) => {
    const base = Number(r.base_qty ?? 0);
    const wastePct = Number(r.waste_factor_pct ?? 0);
    return {
      inventory_item_id: String(r.inventory_item_id),
      qty: base * factor * (1 + wastePct / 100),
    };
  });
}

export const registerCancelOrderRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post("/:id/cancel", async (request, reply) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params as { id: string };
    const body = CancelOrderSchema.parse(request.body);

    const overrideSecret =
      process.env["JWT_SECRET_OVERRIDE"] ??
      process.env["JWT_SECRET_DASHBOARD"] ??
      process.env["JWT_SECRET"];
    if (!overrideSecret) {
      return reply.code(500).send({ error: { code: "SERVER_ERROR", message: "Server misconfiguration." } });
    }

    const token = body.elevation_token ?? body.override_token;
    if (!token) {
      return reply.code(403).send({ error: { code: "OVERRIDE_TOKEN_REQUIRED", message: "Manager override token is required." } });
    }

    let tokenJti = "";
    let tokenRequesterId = "";
    let tokenApproverId = "";
    try {
      if (body.elevation_token) {
        const ev = verifyElevationToken(body.elevation_token);
        if (!ev.permission_key.includes("order:cancel")) {
          return reply.code(403).send({ error: { code: "ELEVATION_TOKEN_MISSING_PERMISSION", message: "Elevation token must grant order:cancel." } });
        }
        tokenJti = ev.jti;
        tokenRequesterId = ev.requester_id;
        tokenApproverId = ev.approver_id;
      } else {
        const payload = jwt.verify(token, overrideSecret, { algorithms: ["HS256"], issuer: "dine-os" }) as Record<string, unknown>;
        if (payload.purpose !== "pin_override" || !String(payload.permission_key ?? "").includes("order:cancel")) {
          return reply.code(403).send({ error: { code: "OVERRIDE_TOKEN_INVALID", message: "Override token must grant order:cancel." } });
        }
        tokenJti = String(payload.jti ?? "");
        tokenRequesterId = typeof payload.requester_id === "string" ? payload.requester_id : "";
        tokenApproverId = typeof payload.approver_id === "string" ? payload.approver_id : "";
        if (!tokenJti || !tokenRequesterId || !tokenApproverId) {
          return reply.code(403).send({ error: { code: "OVERRIDE_TOKEN_MISSING_CLAIMS", message: "Override token is missing approval identity claims." } });
        }
      }
    } catch (err) {
      return reply.code(403).send({ error: { code: "OVERRIDE_TOKEN_INVALID", message: (err as Error).message } });
    }

    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SET LOCAL ROLE pos_app");
      const outletScopeValue = Array.isArray(outletScope)
        ? outletScope.join(",")
        : outletScope;
      await client.query(
        `SELECT
          set_config('app.current_tenant_id', $1, true),
          set_config('app.current_user_id', $2, true),
          set_config('app.current_role', $3, true),
          set_config('app.is_superadmin', 'false', true),
          set_config('app.current_outlet_scope', $4, true)`,
        [tenantId, userId, roleKeys[0] ?? "cashier", outletScopeValue],
      );
      await assertTenantContext(client);

      const pr = await client.query(
        `SELECT id, outlet_id, requested_by_user_id, approved_by_user_id, used_at, expires_at
         FROM pin_override_logs
         WHERE tenant_id = $1 AND (override_token_jti = $2 OR elevation_token_jti = $2)
         LIMIT 1
         FOR UPDATE`,
        [tenantId, tokenJti],
      );
      const pin = pr.rows[0] as Record<string, unknown> | undefined;
      if (!pin || pin.used_at || new Date(String(pin.expires_at)) < new Date()) {
        await client.query("ROLLBACK");
        return reply.code(403).send({ error: { code: "OVERRIDE_TOKEN_NOT_USABLE", message: "Override token not usable." } });
      }
      if (!isIndependentCancellationApproval({
        actorId: userId,
        tokenRequesterId,
        tokenApproverId,
        recordRequesterId: String(pin.requested_by_user_id ?? ""),
        recordApproverId: String(pin.approved_by_user_id ?? ""),
      })) {
        await client.query("ROLLBACK");
        return reply.code(403).send({ error: { code: "OVERRIDE_APPROVAL_INVALID", message: "Cancellation requires a different approver and must be executed by the original requester." } });
      }

      const orderRes = await client.query(
        `SELECT id, outlet_id, status FROM orders WHERE id = $1 AND tenant_id = $2 LIMIT 1 FOR UPDATE`,
        [id, tenantId],
      );
      const order = orderRes.rows[0] as Record<string, unknown> | undefined;
      if (!order) {
        await client.query("ROLLBACK");
        return reply.code(404).send({ error: { code: "NOT_FOUND", message: "Order not found." } });
      }
      if (String(pin.outlet_id) !== String(order.outlet_id)) {
        await client.query("ROLLBACK");
        return reply.code(403).send({ error: { code: "OVERRIDE_OUTLET_MISMATCH", message: "Approval is not valid for this outlet." } });
      }
      const actorHasOutletAccess =
        outletScope === "all" ||
        (Array.isArray(outletScope) && outletScope.includes(String(order.outlet_id)));
      if (!actorHasOutletAccess) {
        await client.query("ROLLBACK");
        return reply.code(403).send({ error: { code: "OUTLET_FORBIDDEN", message: "You do not have access to this outlet." } });
      }
      if (["voided", "refunded", "cancelled"].includes(String(order.status))) {
        await client.query("ROLLBACK");
        return reply.code(409).send({ error: { code: "ORDER_NOT_CANCELLABLE", message: "Order cannot be cancelled in current state." } });
      }

      const itemsRes = await client.query(
        `SELECT id, menu_item_id, variant_id, qty, kitchen_status
         FROM order_items
         WHERE order_id = $1 AND tenant_id = $2`,
        [id, tenantId],
      );

      let pendingReversed = 0;
      let wastageLogged = 0;
      for (const item of itemsRes.rows as Record<string, unknown>[]) {
        const usage = await resolveIngredientUsage(
          client as any,
          tenantId,
          String(item.menu_item_id),
          item.variant_id ? String(item.variant_id) : null,
          Number(item.qty ?? 0),
        );
        const kitchenStatus = String(item.kitchen_status ?? "pending");
        if (kitchenStatus === "pending") {
          for (const ing of usage) {
            const ii = await client.query(
              `SELECT wavg_cost_per_base_unit FROM inventory_items WHERE id = $1 AND tenant_id = $2 LIMIT 1`,
              [ing.inventory_item_id, tenantId],
            );
            const wac = Number(ii.rows[0]?.wavg_cost_per_base_unit ?? 0);
            await client.query(
              `UPDATE inventory_items SET current_stock = current_stock + $1, updated_at = now()
               WHERE id = $2 AND tenant_id = $3`,
              [ing.qty, ing.inventory_item_id, tenantId],
            );
            await client.query(
              `INSERT INTO inventory_movements (
                 id, tenant_id, outlet_id, inventory_item_id, occurred_at, kind, direction, qty, cost_at_movement, reason
               ) VALUES ($1, $2, $3, $4, now(), 'cancel_reversal', 'in', $5, $6, $7)`,
              [randomUUID(), tenantId, order.outlet_id, ing.inventory_item_id, ing.qty, wac, `Order cancel ${id}`],
            );
            pendingReversed++;
          }
        } else if (["preparing", "ready", "served"].includes(kitchenStatus)) {
          for (const ing of usage) {
            const ii = await client.query(
              `SELECT wavg_cost_per_base_unit FROM inventory_items WHERE id = $1 AND tenant_id = $2 LIMIT 1`,
              [ing.inventory_item_id, tenantId],
            );
            const wac = Number(ii.rows[0]?.wavg_cost_per_base_unit ?? 0);
            await client.query(
              `INSERT INTO waste_logs (id, tenant_id, outlet_id, inventory_item_id, qty, cost_pkr, reason, recorded_by, occurred_at)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now())`,
              [randomUUID(), tenantId, order.outlet_id, ing.inventory_item_id, ing.qty, (ing.qty * wac).toFixed(2), `Order cancel wastage ${id}`, userId],
            );
            wastageLogged++;
          }
        }
      }

      const cancelled = await client.query(
        `UPDATE orders
         SET status = 'cancelled', cancel_reason = $1, cancelled_by = $2, cancelled_at = now(), updated_at = now()
         WHERE id = $3 AND tenant_id = $4
           AND status NOT IN ('voided', 'refunded', 'cancelled')`,
        [body.reason, userId, id, tenantId],
      );
      if (cancelled.rowCount !== 1) {
        throw Object.assign(new Error("Order was already processed."), { statusCode: 409 });
      }

      // ── Cancel logs (MISSING_FEATURES_REGISTER §8) ──────────────────────────
      const perItemStatus = itemsRes.rows.map((item: Record<string, unknown>) => ({
        order_item_id: item.id,
        menu_item_id: item.menu_item_id,
        kitchen_status: item.kitchen_status,
      }));
      const stockReversals: Array<{
        inventory_item_id: string; qty: number; direction: "in" | "waste";
      }> = [];
      for (const item of itemsRes.rows as Record<string, unknown>[]) {
        const usage = await resolveIngredientUsage(
          client as any,
          tenantId,
          String(item.menu_item_id),
          item.variant_id ? String(item.variant_id) : null,
          Number(item.qty ?? 0),
        );
        const kitchenStatus = String(item.kitchen_status ?? "pending");
        for (const ing of usage) {
          stockReversals.push({
            inventory_item_id: ing.inventory_item_id,
            qty: ing.qty,
            direction: kitchenStatus === "pending" ? "in" : "waste",
          });
        }
      }
      await client.query(
        `INSERT INTO cancel_logs (id, tenant_id, outlet_id, order_id, actor_id, approver_id, per_item_status_json, stock_reversal_json, reason, occurred_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, now())`,
        [randomUUID(), tenantId, order.outlet_id, id, userId, pin.approved_by_user_id ?? null,
         JSON.stringify(perItemStatus), JSON.stringify(stockReversals), body.reason],
      );

      // ── Loyalty point reversal (Gap-5) ───────────────────────────────────────
      const orderCustRes = await client.query(
        `SELECT customer_id FROM orders WHERE id = $1 AND tenant_id = $2 LIMIT 1`,
        [id, tenantId],
      );
      const customerId = (orderCustRes.rows[0] as any)?.customer_id as string | undefined;
      if (customerId) {
        const ltRes = await client.query(
          `SELECT coalesce(sum(points), 0)::numeric AS total_earned
           FROM loyalty_transactions
           WHERE tenant_id = $1 AND customer_id = $2 AND order_id = $3
             AND transaction_type = 'earn'`,
          [tenantId, customerId, id],
        );
        const pointsEarned = Number((ltRes.rows[0] as any)?.total_earned ?? 0);
        if (pointsEarned > 0) {
          await client.query(
            `UPDATE customers
             SET loyalty_points = loyalty_points - $1,
                 updated_at = now()
             WHERE id = $2 AND tenant_id = $3`,
            [pointsEarned, customerId, tenantId],
          );
          await client.query(
            `INSERT INTO loyalty_transactions (
               id, tenant_id, customer_id, program_id, transaction_type, points, order_id, created_at
             )
             SELECT $1, $2, $3, program_id, 'cancel_reversal', $4, $5
             FROM loyalty_transactions
             WHERE tenant_id = $2 AND customer_id = $3 AND order_id = $6 AND transaction_type = 'earn'
             LIMIT 1`,
            [randomUUID(), tenantId, customerId, -pointsEarned, new Date().toISOString(), id],
          );
        }
      }

      await auditWrite(client as any, {
        tenant_id: tenantId,
        actor_type: "user",
        actor_id: userId,
        outlet_id: String(order.outlet_id),
        module: "orders",
        action: "order:cancelled",
        resource_type: "order",
        resource_id: id,
        after_state: {
          status: "cancelled",
          pending_stock_reversals: pendingReversed,
          wastage_entries: wastageLogged,
        },
      });

      const consumed = await client.query(
        `UPDATE pin_override_logs SET used_at = now()
         WHERE id = $1 AND tenant_id = $2 AND used_at IS NULL`,
        [pin.id, tenantId],
      );
      if (consumed.rowCount !== 1) {
        throw Object.assign(new Error("Approval token has already been consumed."), { statusCode: 409 });
      }

      await client.query("COMMIT");
      return reply.code(201).send({ success: true, pending_stock_reversals: pendingReversed, wastage_entries: wastageLogged });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  });
};
