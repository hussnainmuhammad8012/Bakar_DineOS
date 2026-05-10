/**
 * apps/api/src/routes/delivery/index.ts
 *
 * Part 12: Delivery Integration
 *
 * Webhooks for Foodpanda, Careem, Cheetay.
 * Own Fleet dispatch endpoints.
 */
import type { FastifyPluginAsync } from "fastify";
import { getPool } from "@pos/db/client";
import { randomUUID } from "crypto";
import {
  verifyWebhookSignature,
  signatureHeaderName,
  mapThirdPartyOrder,
} from "@pos/delivery";
import type { ThirdPartyPlatform, ThirdPartyOrder } from "@pos/delivery";

const deliveryRoutes: FastifyPluginAsync = async (fastify) => {
  // ─── Shared Webhook Processor ─────────────────────────────────────────────
  async function processWebhook(
    platform: ThirdPartyPlatform,
    req: any,
    reply: any,
    extractBody: (body: any) => {
      event: string;
      order: any;
      occurredAt: string;
    },
  ) {
    const pool = getPool();
    const rawBody = (req as any).rawBody || JSON.stringify(req.body);
    const signature =
      (req.headers[signatureHeaderName(platform)] as string) || "";

    const { event, order } = extractBody(req.body);

    // Attempt to lookup config using the external_outlet_id
    const { rows: configRow } = await pool.query(
      `
      SELECT tenant_id, outlet_id, encrypted_webhook_secret, auto_accept, is_enabled
      FROM third_party_platform_configs
      WHERE platform = $1 AND external_outlet_id = $2
    `,
      [platform, order.external_outlet_id],
    );

    if (!configRow.length) {
      await logWebhook(
        pool,
        null,
        null,
        platform,
        event,
        false,
        order.external_order_id,
        404,
        req.body,
        "Unknown external_outlet_id",
      );
      return reply.code(404).send({ error: "Unknown outlet" });
    }

    const config = configRow[0];
    if (!config.is_enabled) {
      await logWebhook(
        pool,
        config.tenant_id,
        config.outlet_id,
        platform,
        event,
        true,
        order.external_order_id,
        403,
        req.body,
        "Platform disabled for this outlet",
      );
      return reply.code(403).send({ error: "Platform disabled" });
    }

    // Verify signature
    const isValid = verifyWebhookSignature(
      platform,
      rawBody,
      config.encrypted_webhook_secret,
      signature,
    );
    if (!isValid) {
      await logWebhook(
        pool,
        config.tenant_id,
        config.outlet_id,
        platform,
        event,
        false,
        order.external_order_id,
        401,
        req.body,
        "Invalid signature",
      );
      return reply.code(401).send({ error: "Invalid signature" });
    }

    // Process Event
    try {
      if (event === "order.created") {
        // Idempotency
        const { rows: existing } = await pool.query(
          `SELECT id FROM delivery_orders WHERE platform = $1 AND external_order_id = $2`,
          [platform, order.external_order_id],
        );
        if (existing.length > 0) {
          await logWebhook(
            pool,
            config.tenant_id,
            config.outlet_id,
            platform,
            event,
            true,
            order.external_order_id,
            200,
            req.body,
          );
          return reply
            .code(200)
            .send({ success: true, message: "Already processed" });
        }

        const mappedOrder = await mapThirdPartyOrder(
          pool,
          config.tenant_id,
          config.outlet_id,
          platform,
          order as ThirdPartyOrder,
        );

        const internalOrderId = randomUUID();
        await pool.query(
          `
          INSERT INTO orders (
            id, tenant_id, outlet_id, order_type, platform_pricing,
            status, subtotal_pkr, total_pkr
          ) VALUES ($1, $2, $3, 'delivery', $4, $5, $6, $6)
        `,
          [
            internalOrderId,
            config.tenant_id,
            config.outlet_id,
            platform,
            config.auto_accept ? "accepted" : "open",
            mappedOrder.total_pkr,
          ],
        );

        await pool.query(
          `
          INSERT INTO delivery_orders (
            id, tenant_id, outlet_id, order_id, platform, external_order_id, external_ref_no,
            status, customer_name, customer_phone, delivery_address, geo_lat, geo_lng,
            fee_pkr, cod_pkr, commission_pct, commission_pkr
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
        `,
          [
            randomUUID(),
            config.tenant_id,
            config.outlet_id,
            internalOrderId,
            platform,
            mappedOrder.external_order_id,
            mappedOrder.external_ref_no,
            "pending",
            mappedOrder.customer_name,
            mappedOrder.customer_phone,
            mappedOrder.delivery_address,
            mappedOrder.geo_lat || null,
            mappedOrder.geo_lng || null,
            0,
            mappedOrder.cod_pkr,
            mappedOrder.commission_pct || null,
            mappedOrder.commission_pct
              ? (mappedOrder.total_pkr * mappedOrder.commission_pct) / 100
              : null,
          ],
        );
      } else if (event === "order.cancelled") {
        const { rows: existing } = await pool.query(
          `SELECT id, order_id FROM delivery_orders WHERE platform = $1 AND external_order_id = $2`,
          [platform, order.external_order_id],
        );
        if (existing.length > 0) {
          const row = existing[0];
          await pool.query(
            `UPDATE delivery_orders SET status = 'cancelled', cancelled_at = now(), cancel_reason = 'third_party_cancelled' WHERE id = $1`,
            [row.id],
          );
          await pool.query(
            `UPDATE orders SET status = 'cancelled', updated_at = now() WHERE id = $1`,
            [row.order_id],
          );
        }
      }

      await logWebhook(
        pool,
        config.tenant_id,
        config.outlet_id,
        platform,
        event,
        true,
        order.external_order_id,
        200,
        req.body,
      );
      return reply.code(200).send({ success: true });
    } catch (err: any) {
      await logWebhook(
        pool,
        config.tenant_id,
        config.outlet_id,
        platform,
        event,
        true,
        order.external_order_id,
        500,
        req.body,
        err.message,
      );
      return reply
        .code(500)
        .send({ error: "Internal server error processing webhook" });
    }
  }

  async function logWebhook(
    pool: ReturnType<typeof getPool>,
    tenantId: string | null,
    outletId: string | null,
    platform: string,
    event: string,
    valid: boolean,
    extOrderId: string | null,
    status: number,
    payload: any,
    err?: string,
  ) {
    await pool.query(
      `
      INSERT INTO third_party_webhook_logs (tenant_id, outlet_id, platform, event, signature_valid, external_order_id, http_status_returned, payload, error)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    `,
      [
        tenantId,
        outletId,
        platform,
        event,
        valid,
        extOrderId,
        status,
        JSON.stringify(payload),
        err || null,
      ],
    );
  }

  // ─── Foodpanda ────────────────────────────────────────────────────────────
  fastify.post("/webhooks/foodpanda", async (req, reply) => {
    return processWebhook("foodpanda", req, reply, (body) => ({
      event: body.event,
      order: body.order,
      occurredAt: body.occurred_at,
    }));
  });

  // ─── Careem ───────────────────────────────────────────────────────────────
  fastify.post("/webhooks/careem", async (req, reply) => {
    return processWebhook("careem", req, reply, (body) => ({
      event: body.event,
      order: body.order,
      occurredAt: body.occurred_at,
    }));
  });

  // ─── Cheetay ──────────────────────────────────────────────────────────────
  fastify.post("/webhooks/cheetay", async (req, reply) => {
    return processWebhook("cheetay", req, reply, (body) => ({
      event: body.event,
      order: body.order,
      occurredAt: body.occurred_at,
    }));
  });

  // ─── Own Fleet ────────────────────────────────────────────────────────────
  fastify.post("/orders/:order_id/dispatch", async (req, reply) => {
    const { tenant_id, id: user_id } = (req as any).user;
    const { order_id } = (req as any).params;
    const { rider_id } = req.body as any;
    const pool = getPool();

    const { rows: orderRows } = await pool.query(
      `SELECT outlet_id, status FROM orders WHERE id = $1 AND tenant_id = $2`,
      [order_id, tenant_id],
    );
    if (!orderRows.length)
      return reply.code(404).send({ error: "Order not found" });

    const outletId = orderRows[0].outlet_id;

    const { rows: dispatcherRows } = await pool.query(
      `SELECT id FROM dispatchers WHERE user_id = $1 AND outlet_id = $2`,
      [user_id, outletId],
    );
    if (!dispatcherRows.length)
      return reply
        .code(403)
        .send({ error: "User is not an active dispatcher" });

    await pool.query(
      `
      INSERT INTO delivery_orders (tenant_id, outlet_id, order_id, platform, rider_id, dispatcher_id, status, assigned_at)
      VALUES ($1, $2, $3, 'own_fleet', $4, $5, 'assigned', now())
    `,
      [tenant_id, outletId, order_id, rider_id, dispatcherRows[0].id],
    );

    return reply.code(200).send({ success: true });
  });
};

export default deliveryRoutes;
