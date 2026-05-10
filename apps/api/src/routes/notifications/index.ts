/**
 * apps/api/src/routes/notifications/index.ts
 *
 * Part 17.7 — Notification System API
 */
import type { FastifyPluginAsync } from "fastify";
import { getPool } from "@pos/db/client";
import { NotificationService } from "@pos/notifications";

const notificationRoutes: FastifyPluginAsync = async (fastify) => {
  const notifService = new NotificationService(getPool());

  // GET /api/v1/notifications
  fastify.get("/", async (req, reply) => {
    const { id: user_id, tenantId: tenant_id } = req.authUser;
    const pool = getPool();

    const { rows } = await pool.query(
      `
      SELECT id, event_key, severity, title_en, title_ur, body_en, body_ur, action_url, created_at, read_at
      FROM notifications
      WHERE tenant_id = $1 AND recipient_user_id = $2
      ORDER BY created_at DESC
      LIMIT 50
    `,
      [tenant_id, user_id],
    );

    return reply.send({ success: true, data: rows });
  });

  // POST /api/v1/notifications/:id/read
  fastify.post("/:id/read", async (req, reply) => {
    const { id: user_id, tenantId: tenant_id } = req.authUser;
    const { id } = req.params as { id: string };
    const pool = getPool();

    await pool.query(
      `
      UPDATE notifications
      SET read_at = now()
      WHERE id = $1 AND tenant_id = $2 AND recipient_user_id = $3
    `,
      [id, tenant_id, user_id],
    );

    return reply.send({ success: true });
  });

  // POST /api/v1/notifications/test (Part 17.7)
  fastify.post("/test", async (req, reply) => {
    const { id: user_id, tenantId: tenant_id } = req.authUser;

    const notifId = await notifService.dispatch({
      tenant_id,
      recipient_user_id: user_id,
      event_key: "system:test",
      severity: "info",
      title_en: "Test Notification",
      title_ur: "ٹیسٹ نوٹیفکیشن",
      body_en: "This is a test notification to verify channel routing.",
      body_ur: "یہ چینل روٹنگ کی تصدیق کے لیے ایک ٹیسٹ نوٹیفکیشن ہے۔",
      resource_type: "test",
    });

    return reply.send({
      success: true,
      message: "Test notification dispatched across all configured channels",
      data: { notification_id: notifId },
    });
  });
};

export default notificationRoutes;
