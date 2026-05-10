import type { FastifyInstance, FastifyRequest } from "fastify";
import { getPool } from "@pos/db/client";
import { randomUUID } from "crypto";

export default async function superadminRoutes(fastify: FastifyInstance) {
  // POST /api/superadmin/v1/clients - Create a new client
  fastify.post("/clients", async (request: FastifyRequest, reply) => {
    const body = request.body as any;
    const pool = getPool();

    try {
      // Validate required fields
      const {
        legal_name,
        display_name,
        primary_contact_name,
        primary_contact_phone,
        primary_contact_email,
        billing_email,
        ownership_arch,
        subscription_plan_id,
        ntn,
        strn,
        cnic_of_owner,
        province,
        default_timezone = "Asia/Karachi",
        default_locale = "en-PK",
        notes_internal,
        is_demo = false,
      } = body;

      if (!legal_name || !display_name || !primary_contact_name || 
          !primary_contact_phone || !primary_contact_email || 
          !billing_email || !ownership_arch || !subscription_plan_id) {
        return reply.code(400).send({
          error: "Missing required fields",
          required: [
            "legal_name",
            "display_name",
            "primary_contact_name",
            "primary_contact_phone",
            "primary_contact_email",
            "billing_email",
            "ownership_arch",
            "subscription_plan_id",
          ],
        });
      }

      // Validate ownership_arch enum
      if (!["A_single_owner", "B_partnership", "C_franchise"].includes(ownership_arch)) {
        return reply.code(400).send({
          error: "Invalid ownership_arch",
          valid_values: ["A_single_owner", "B_partnership", "C_franchise"],
        });
      }

      // Check if subscription plan exists
      const { rows: planRows } = await pool.query(
        "SELECT id FROM subscription_plans WHERE id = $1 AND is_active = true",
        [subscription_plan_id]
      );

      if (planRows.length === 0) {
        return reply.code(400).send({
          error: "Invalid subscription_plan_id",
          message: "Subscription plan not found or inactive",
        });
      }

      const clientId = randomUUID();
      const superadminId = (request as any).user?.id; // Get from auth middleware if available

      // Start transaction
      await pool.query("BEGIN");

      // Insert client
      const { rows: clientRows } = await pool.query(
        `INSERT INTO clients (
          id, legal_name, display_name, ntn, strn, cnic_of_owner,
          primary_contact_name, primary_contact_phone, primary_contact_email,
          billing_email, ownership_arch, subscription_plan_id,
          subscription_status, province, default_timezone, default_locale,
          notes_internal, is_demo, created_by_superadmin, created_at, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, NOW(), NOW()
        ) RETURNING *`,
        [
          clientId,
          legal_name,
          display_name,
          ntn,
          strn,
          cnic_of_owner,
          primary_contact_name,
          primary_contact_phone,
          primary_contact_email,
          billing_email,
          ownership_arch,
          subscription_plan_id,
          "trial", // default subscription_status
          province,
          default_timezone,
          default_locale,
          notes_internal,
          is_demo,
          superadminId,
        ]
      );

      // Insert default client_settings
      await pool.query(
        `INSERT INTO client_settings (
          client_id, default_gst_pct, default_service_charge_pct,
          rounding_strategy, business_day_cutover_hour, enforce_shift_hour_login,
          pin_lockout_threshold, pin_lockout_minutes, cash_variance_alert_threshold_pkr,
          high_void_alert_pct, large_discount_alert_threshold_pkr,
          receipt_show_qr, whatsapp_enabled, loyalty_enabled, reviews_enabled,
          fbr_enabled, pra_enabled, default_kitchen_routing, updated_at
        ) VALUES (
          $1, 0, 0, 'nearest_1', 4, true, 5, 15, 200, 5.00, 500,
          true, false, false, false, false, false, 'printer', NOW()
        )`,
        [clientId]
      );

      await pool.query("COMMIT");

      return reply.code(201).send({
        success: true,
        client: clientRows[0],
      });
    } catch (error: any) {
      await pool.query("ROLLBACK");
      fastify.log.error({ error }, "Error creating client");
      return reply.code(500).send({
        error: "Failed to create client",
        message: error.message,
      });
    }
  });

  // GET /api/superadmin/v1/clients - List all clients
  fastify.get("/clients", async (request: FastifyRequest, reply) => {
    const pool = getPool();

    try {
      const { rows } = await pool.query(
        `SELECT 
          c.*,
          sp.code as subscription_plan_code,
          sp.display_name as subscription_plan_name
        FROM clients c
        LEFT JOIN subscription_plans sp ON c.subscription_plan_id = sp.id
        ORDER BY c.created_at DESC`
      );

      return reply.send({
        success: true,
        clients: rows,
      });
    } catch (error: any) {
      fastify.log.error({ error }, "Error fetching clients");
      return reply.code(500).send({
        error: "Failed to fetch clients",
        message: error.message,
      });
    }
  });

  // GET /api/superadmin/v1/clients/:id - Get single client
  fastify.get("/clients/:id", async (request: FastifyRequest, reply) => {
    const { id } = request.params as { id: string };
    const pool = getPool();

    try {
      const { rows } = await pool.query(
        `SELECT 
          c.*,
          sp.code as subscription_plan_code,
          sp.display_name as subscription_plan_name,
          cs.*
        FROM clients c
        LEFT JOIN subscription_plans sp ON c.subscription_plan_id = sp.id
        LEFT JOIN client_settings cs ON c.id = cs.client_id
        WHERE c.id = $1`,
        [id]
      );

      if (rows.length === 0) {
        return reply.code(404).send({
          error: "Client not found",
        });
      }

      return reply.send({
        success: true,
        client: rows[0],
      });
    } catch (error: any) {
      fastify.log.error({ error }, "Error fetching client");
      return reply.code(500).send({
        error: "Failed to fetch client",
        message: error.message,
      });
    }
  });
}
