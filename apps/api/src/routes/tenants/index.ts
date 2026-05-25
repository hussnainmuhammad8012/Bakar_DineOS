import type { FastifyInstance, FastifyRequest } from "fastify";
import { getPool } from "@pos/db/client";

export default async function tenantsRoutes(fastify: FastifyInstance) {
  // GET /api/v1/tenants/test
  fastify.get("/test", async () => {
    return { status: "ok", message: "Tenants API is reachable" };
  });

  // GET /api/v1/tenants/settings
  fastify.get("/settings", async (request: FastifyRequest, reply) => {
    const tenantId: string | undefined =
      (request as any).authUser?.tenantId ??
      (request as any).user?.tenant_id ??
      (request as any).user?.tenantId;

    if (!tenantId) {
      return reply.code(401).send({ error: "UNAUTHORIZED", message: "No tenant context" });
    }

    const pool = getPool();

    const { rows: clients } = await pool.query(
      "SELECT legal_name, display_name, ntn, strn, cnic_of_owner, primary_contact_name, primary_contact_phone, primary_contact_email, ownership_arch, default_timezone FROM clients WHERE id = $1",
      [tenantId],
    );

    const { rows: settings } = await pool.query(
      "SELECT * FROM client_settings WHERE client_id = $1",
      [tenantId],
    );

    return {
      client: clients[0] || null,
      settings: settings[0] || null,
    };
  });

  // PATCH /api/v1/tenants/settings
  fastify.patch("/settings", async (request: FastifyRequest, reply) => {
    const tenantId: string | undefined =
      (request as any).authUser?.tenantId ??
      (request as any).user?.tenant_id ??
      (request as any).user?.tenantId;

    if (!tenantId) {
      return reply.code(401).send({ error: "UNAUTHORIZED", message: "No tenant context" });
    }

    const body = request.body as any;
    const pool = getPool();

    if (body.client) {
      const { display_name, ntn, strn } = body.client;
      await pool.query(
        `
        UPDATE clients SET
          display_name = COALESCE($1, display_name),
          ntn = COALESCE($2, ntn),
          strn = COALESCE($3, strn),
          updated_at = NOW()
        WHERE id = $4
      `,
        [display_name, ntn, strn, tenantId],
      );
    }

    if (body.settings) {
      const {
        default_gst_pct,
        default_service_charge_pct,
        receipt_footer_text,
      } = body.settings;
      await pool.query(
        `
        UPDATE client_settings SET
          default_gst_pct = COALESCE($1, default_gst_pct),
          default_service_charge_pct = COALESCE($2, default_service_charge_pct),
          receipt_footer_text = COALESCE($3, receipt_footer_text),
          updated_at = NOW()
        WHERE client_id = $4
      `,
        [
          default_gst_pct,
          default_service_charge_pct,
          receipt_footer_text,
          tenantId,
        ],
      );
    }

    return { success: true };
  });
}
