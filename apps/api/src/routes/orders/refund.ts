import type { FastifyPluginAsync } from "fastify";
import jwt from "jsonwebtoken";
import { randomUUID } from "crypto";
import { getPool } from "@pos/db/client";
import { verifyElevationToken } from "@pos/auth";
import { auditWrite } from "../../middleware/audit-write.ts";
import { RefundOrderSchema } from "@pos/validators/api/refund";

export const registerRefundOrderRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post("/:id/refund", async (request, reply) => {
    const { tenantId, id: userId } = request.authUser;
    const { id } = (request as any).params as { id: string };
    const body = RefundOrderSchema.parse(request.body);
    const pool = getPool();

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const orderRes = await client.query(
        `SELECT id, outlet_id, status, total_pkr, subtotal_pkr, discount_pkr, gst_pkr, service_charge_pkr
         FROM orders WHERE id = $1 AND tenant_id = $2 LIMIT 1`,
        [id, tenantId],
      );
      const order = orderRes.rows[0] as Record<string, unknown> | undefined;
      if (!order) {
        await client.query("ROLLBACK");
        return reply.code(404).send({ error: { code: "NOT_FOUND", message: "Order not found." } });
      }
      if (!["paid", "partially_paid", "refunded"].includes(String(order.status))) {
        await client.query("ROLLBACK");
        return reply.code(422).send({ error: { code: "ORDER_NOT_PAID", message: "Only paid orders can be refunded." } });
      }

      const paymentsRes = await client.query(
        `SELECT id, method, amount_pkr
         FROM payments
         WHERE tenant_id = $1 AND order_id = $2 AND is_voided = FALSE
         ORDER BY created_at ASC`,
        [tenantId, id],
      );
      if (paymentsRes.rows.length === 0) {
        await client.query("ROLLBACK");
        return reply.code(422).send({ error: { code: "PAYMENT_NOT_FOUND", message: "No payment found for order." } });
      }

      const originalMethod = String(paymentsRes.rows[0]?.method ?? "");
      const isCrossTender = originalMethod !== body.refund_method;

      let tokenOneJti: string | null = null;
      let tokenTwoJti: string | null = null;
      if (isCrossTender) {
        if (!body.override_tokens || body.override_tokens.length !== 2) {
          await client.query("ROLLBACK");
          return reply.code(403).send({ error: { code: "DUAL_OVERRIDE_REQUIRED", message: "Cross-tender refund requires two override tokens." } });
        }

        const secret =
          process.env["JWT_SECRET_ELEVATION"] ??
          process.env["JWT_SECRET_OVERRIDE"] ??
          process.env["JWT_SECRET_DASHBOARD"] ??
          process.env["JWT_SECRET"];
        if (!secret) {
          await client.query("ROLLBACK");
          return reply.code(500).send({ error: { code: "SERVER_ERROR", message: "Server misconfiguration." } });
        }

        const approverIds = new Set<string>();
        for (const [idx, token] of body.override_tokens.entries()) {
          let tokenJti = "";
          try {
            const ev = verifyElevationToken(token);
            if (!ev.permission_key.includes("order:refund")) {
              await client.query("ROLLBACK");
              return reply.code(403).send({ error: { code: "ELEVATION_TOKEN_MISSING_PERMISSION", message: "Token must grant order:refund." } });
            }
            tokenJti = ev.jti;
          } catch {
            const payload = jwt.verify(token, secret, { algorithms: ["HS256"], issuer: "dine-os" }) as Record<string, unknown>;
            if (payload.purpose !== "pin_override" || !String(payload.permission_key ?? "").includes("order:refund")) {
              await client.query("ROLLBACK");
              return reply.code(403).send({ error: { code: "OVERRIDE_TOKEN_INVALID", message: "Token must grant order:refund." } });
            }
            tokenJti = String(payload.jti ?? "");
          }

          const row = await client.query(
            `SELECT id, approved_by_user_id, used_at, expires_at
             FROM pin_override_logs
             WHERE tenant_id = $1 AND (override_token_jti = $2 OR elevation_token_jti = $2)
             LIMIT 1`,
            [tenantId, tokenJti],
          );
          const pin = row.rows[0] as Record<string, unknown> | undefined;
          if (!pin || pin.used_at || new Date(String(pin.expires_at)) < new Date()) {
            await client.query("ROLLBACK");
            return reply.code(403).send({ error: { code: "OVERRIDE_TOKEN_NOT_USABLE", message: "Override token not usable." } });
          }
          approverIds.add(String(pin.approved_by_user_id));
          if (idx === 0) tokenOneJti = tokenJti;
          if (idx === 1) tokenTwoJti = tokenJti;
        }
        if (approverIds.size !== 2) {
          await client.query("ROLLBACK");
          return reply.code(403).send({ error: { code: "DUAL_MANAGER_REQUIRED", message: "Cross-tender requires two distinct managers." } });
        }
      } else if (body.override_tokens && body.override_tokens.length > 0) {
        await client.query("ROLLBACK");
        return reply.code(422).send({ error: { code: "UNNEEDED_OVERRIDE_TOKEN", message: "Override tokens are only allowed for cross-tender refunds." } });
      }

      const paidTotal = paymentsRes.rows.reduce((sum, r) => sum + Number(r.amount_pkr ?? 0), 0);
      if (body.amount_pkr > paidTotal) {
        await client.query("ROLLBACK");
        return reply.code(422).send({ error: { code: "REFUND_EXCEEDS_PAID", message: "Refund amount exceeds paid amount." } });
      }

      const proportion = paidTotal <= 0 ? 0 : body.amount_pkr / paidTotal;
      const proportionalDiscount = Number(order.discount_pkr ?? 0) * proportion;
      const proportionalTax = Number(order.gst_pkr ?? 0) * proportion;

      const refundId = randomUUID();
      await client.query(
        `INSERT INTO refunds (
           id, tenant_id, outlet_id, order_id, payment_id, amount_pkr, reason, refund_method,
           is_cross_tender, override_token_1_jti, override_token_2_jti, approved_by, processed_at, created_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12, now(), now())`,
        [
          refundId,
          tenantId,
          order.outlet_id,
          id,
          String(paymentsRes.rows[0]?.id ?? ""),
          body.amount_pkr.toFixed(2),
          body.reason,
          body.refund_method,
          isCrossTender,
          tokenOneJti,
          tokenTwoJti,
          userId,
        ],
      );

      await client.query(
        `UPDATE orders
         SET status = CASE WHEN $1 >= total_pkr THEN 'refunded' ELSE status END,
             updated_at = now()
         WHERE id = $2 AND tenant_id = $3`,
        [body.amount_pkr, id, tenantId],
      );

      // ── Loyalty point proportional reversal (Gap-6) ───────────────────────────
      const orderCustRes = await client.query(
        `SELECT customer_id FROM orders WHERE id = $1 AND tenant_id = $2 LIMIT 1`,
        [id, tenantId],
      );
      const customerId = (orderCustRes.rows[0] as any)?.customer_id as string | undefined;
      if (customerId && proportion > 0) {
        const ltRes = await client.query(
          `SELECT coalesce(sum(points), 0)::numeric AS total_earned
           FROM loyalty_transactions
           WHERE tenant_id = $1 AND customer_id = $2 AND order_id = $3
             AND transaction_type = 'earn'`,
          [tenantId, customerId, id],
        );
        const totalEarned = Number((ltRes.rows[0] as any)?.total_earned ?? 0);
        if (totalEarned > 0) {
          const pointsToDeduct = Number((totalEarned * proportion).toFixed(2));
          await client.query(
            `UPDATE customers
             SET loyalty_points = loyalty_points - $1,
                 updated_at = now()
             WHERE id = $2 AND tenant_id = $3`,
            [pointsToDeduct, customerId, tenantId],
          );
          await client.query(
            `INSERT INTO loyalty_transactions (
               id, tenant_id, customer_id, program_id, transaction_type, points, order_id, created_at
             )
             SELECT $1, $2, $3, program_id, 'refund_reversal', $4, $5
             FROM loyalty_transactions
             WHERE tenant_id = $2 AND customer_id = $3 AND order_id = $6 AND transaction_type = 'earn'
             LIMIT 1`,
            [randomUUID(), tenantId, customerId, -pointsToDeduct, new Date().toISOString(), id],
          );
        }
      }

      // ── Refund logs (MISSING_FEATURES_REGISTER §8) ───────────────────────────
      await client.query(
        `INSERT INTO refund_logs (id, tenant_id, outlet_id, order_id, actor_id, approver_ids,
          original_tender_json, refund_tender_json, amount_pkr, reason_code, auditor_flag, occurred_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, now())`,
        [
          randomUUID(), tenantId, order.outlet_id, id, userId,
          JSON.stringify(isCrossTender ? [tokenOneJti, tokenTwoJti].filter(Boolean) : []),
          JSON.stringify({ method: originalMethod, amount_pkr: paidTotal }),
          JSON.stringify({ method: body.refund_method, amount_pkr: body.amount_pkr }),
          body.amount_pkr.toFixed(2),
          body.reason,
          isCrossTender,
        ],
      );

      await auditWrite(client as any, {
        tenant_id: tenantId,
        actor_type: "user",
        actor_id: userId,
        outlet_id: String(order.outlet_id),
        module: "orders",
        action: "order:refund_executed",
        resource_type: "order",
        resource_id: id,
        after_state: {
          refund_id: refundId,
          amount_pkr: body.amount_pkr,
          refund_method: body.refund_method,
          original_method: originalMethod,
          proportional_discount_pkr: Number(proportionalDiscount.toFixed(2)),
          proportional_tax_pkr: Number(proportionalTax.toFixed(2)),
          service_charge_pkr: Number((Number(order.service_charge_pkr ?? 0) * proportion).toFixed(2)),
          is_cross_tender: isCrossTender,
        },
      });
      if (isCrossTender) {
        await auditWrite(client as any, {
          tenant_id: tenantId,
          actor_type: "user",
          actor_id: userId,
          outlet_id: String(order.outlet_id),
          module: "orders",
          action: "order:cross_tender_refund",
          resource_type: "order",
          resource_id: id,
          after_state: { refund_id: refundId, amount_pkr: body.amount_pkr, refund_method: body.refund_method, original_method: originalMethod },
        });
      }

      await client.query("COMMIT");
      return reply.code(201).send({ success: true, refund_id: refundId, is_cross_tender: isCrossTender });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  });
};
