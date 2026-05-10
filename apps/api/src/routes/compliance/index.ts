/**
 * apps/api/src/routes/compliance/index.ts
 *
 * Part 10 — FBR/PRA Compliance REST API
 *
 * All routes are feature-flag gated at the middleware level.
 * If no compliance flag is enabled for the tenant, every route returns 403.
 *
 * Routes:
 *   GET    /api/v1/compliance/fbr/summary
 *   GET    /api/v1/compliance/fbr/queue
 *   POST   /api/v1/compliance/fbr/queue/:id/retry
 *   POST   /api/v1/compliance/fbr/queue/:id/abandon
 *   POST   /api/v1/compliance/fbr/test-connection
 *   GET    /api/v1/compliance/flags                (superadmin: get all flags for tenant)
 *   PATCH  /api/v1/compliance/flags/:flag          (superadmin: toggle flag)
 */
import type { FastifyPluginAsync } from "fastify";
import { isComplianceEnabled } from "@pos/tax-engine";
import { getEnabledFlags } from "@pos/feature-flags/server";
import { getPool } from "@pos/db/client";

const complianceRoutes: FastifyPluginAsync = async (fastify) => {
  // ─── Guard: require at least one compliance flag on ───────────────────────
  fastify.addHook("preHandler", async (req, reply) => {
    // Feature flag management endpoints are exempted (superadmin only)
    if (req.url.includes("/flags")) return;

    const tenantId: string = (req as any).user?.tenant_id;
    if (!tenantId) return reply.code(401).send({ error: "Unauthorized" });

    const flags = await getEnabledFlags(tenantId);
    if (!isComplianceEnabled(new Set(flags))) {
      return reply.code(403).send({
        error: "compliance_disabled",
        message:
          "No compliance module is enabled for this tenant. Contact your administrator.",
      });
    }
  });

  // ─── GET /compliance/fbr/summary ──────────────────────────────────────────
  fastify.get("/fbr/summary", async (req, reply) => {
    const tenantId: string = (req as any).user.tenant_id;
    const pool = getPool();

    const { rows } = await pool.query<any>(
      `
      SELECT
        COUNT(*) FILTER (WHERE status = 'submitted' AND created_at > now() - INTERVAL '24h') AS submitted_24h,
        COUNT(*) FILTER (WHERE status = 'queued' OR status = 'retry_pending')                AS pending,
        COUNT(*) FILTER (WHERE status = 'rejected')                                          AS rejected,
        COUNT(*) FILTER (WHERE status = 'retry_pending')                                     AS retry_queue,
        ROUND(
          100.0 * COUNT(*) FILTER (WHERE status = 'submitted') /
          NULLIF(COUNT(*) FILTER (WHERE status IN ('submitted','rejected')), 0)
        , 1)                                                                                 AS success_pct,
        ROUND(AVG(EXTRACT(EPOCH FROM (submitted_at - created_at)) * 1000)
          FILTER (WHERE status = 'submitted'), 0)                                            AS avg_latency_ms
      FROM fiscal_invoices
      WHERE tenant_id = $1
    `,
      [tenantId],
    );

    const row = rows[0] ?? {};
    return reply.send({
      submitted_24h: Number(row.submitted_24h ?? 0),
      pending: Number(row.pending ?? 0),
      rejected: Number(row.rejected ?? 0),
      retry_queue: Number(row.retry_queue ?? 0),
      success_pct: row.success_pct ? Number(row.success_pct) : null,
      avg_latency_ms: row.avg_latency_ms ? Number(row.avg_latency_ms) : null,
    });
  });

  // ─── GET /compliance/fbr/queue ────────────────────────────────────────────
  fastify.get<{
    Querystring: { status?: string; limit?: string; offset?: string };
  }>("/fbr/queue", async (req, reply) => {
    const tenantId: string = (req as any).user.tenant_id;
    const { status, limit = "50", offset = "0" } = req.query;
    const pool = getPool();

    const { rows } = await pool.query<any>(
      `
        SELECT fi.id, fi.order_id, fi.authority_code, fi.status,
               fi.invoice_ref_no, fi.authority_invoice_number,
               fi.last_error, fi.retries, fi.max_retries, fi.next_retry_at,
               fi.submitted_at, fi.created_at,
               fiq.attempt, fiq.job_id
        FROM fiscal_invoices fi
        LEFT JOIN LATERAL (
          SELECT attempt, job_id FROM fiscal_invoice_queues
          WHERE fiscal_invoice_id = fi.id
          ORDER BY scheduled_for DESC LIMIT 1
        ) fiq ON true
        WHERE fi.tenant_id = $1
          ${status ? "AND fi.status = $4" : ""}
        ORDER BY fi.created_at DESC
        LIMIT $2 OFFSET $3
      `,
      status
        ? [tenantId, Number(limit), Number(offset), status]
        : [tenantId, Number(limit), Number(offset)],
    );

    return reply.send({ items: rows });
  });

  // ─── POST /compliance/fbr/queue/:id/retry ────────────────────────────────
  fastify.post<{ Params: { id: string } }>(
    "/fbr/queue/:id/retry",
    async (req, reply) => {
      const tenantId: string = (req as any).user.tenant_id;
      const { id } = req.params;
      const pool = getPool();

      const { rows } = await pool.query<any>(
        `
      UPDATE fiscal_invoices
      SET status = 'queued', retries = 0, next_retry_at = now(), updated_at = now()
      WHERE id = $1 AND tenant_id = $2
        AND status IN ('rejected','retry_pending','requires_manual_review')
      RETURNING id
    `,
        [id, tenantId],
      );

      if (!rows.length) {
        return reply.code(404).send({ error: "not_found_or_not_retriable" });
      }

      return reply.send({ ok: true });
    },
  );

  // ─── POST /compliance/fbr/queue/:id/abandon ───────────────────────────────
  fastify.post<{
    Params: { id: string };
    Body: { manager_pin: string; reason: string };
  }>("/fbr/queue/:id/abandon", async (req, reply) => {
    const tenantId: string = (req as any).user.tenant_id;
    const { id } = req.params;
    const { reason } = req.body;
    const pool = getPool();

    const { rows } = await pool.query<any>(
      `
      UPDATE fiscal_invoices
      SET status = 'abandoned', last_error = $3, updated_at = now()
      WHERE id = $1 AND tenant_id = $2
        AND status NOT IN ('submitted','abandoned')
      RETURNING id
    `,
      [id, tenantId, reason ?? "Manually abandoned"],
    );

    if (!rows.length) {
      return reply.code(404).send({ error: "not_found_or_already_submitted" });
    }

    await pool.query(
      `
      INSERT INTO compliance_audit_log (tenant_id, flag_name, new_value, changed_by, reason)
      VALUES ($1, 'manual_abandon', false, $2, $3)
    `,
      [tenantId, (req as any).user.sub, reason],
    );

    return reply.send({ ok: true });
  });

  // ─── POST /compliance/fbr/test-connection ────────────────────────────────
  fastify.post<{ Body: { outlet_id: string; authority_code: string } }>(
    "/fbr/test-connection",
    async (req, reply) => {
      const tenantId: string = (req as any).user.tenant_id;
      const { outlet_id, authority_code } = req.body;
      const pool = getPool();

      const { rows: ota } = await pool.query<any>(
        `
        SELECT * FROM outlet_tax_authorities
        WHERE tenant_id = $1 AND outlet_id = $2 AND authority_code = $3
      `,
        [tenantId, outlet_id, authority_code],
      );

      if (!ota.length) {
        return reply
          .code(404)
          .send({ error: "outlet_authority_not_configured" });
      }

      const creds = {
        authority_code: ota[0].authority_code,
        registration_number: ota[0].registration_number,
        api_key: ota[0].encrypted_api_key, // TODO: decrypt in production
        use_sandbox: ota[0].use_sandbox,
      };

      const { FbrAdapter } = await import("@pos/tax-engine");
      const result = await FbrAdapter.testConnection(creds);

      await pool.query(
        `
        UPDATE outlet_tax_authorities
        SET last_test_at = now(), last_test_ok = $3, last_test_error = $4, updated_at = now()
        WHERE id = $1 AND tenant_id = $2
      `,
        [ota[0].id, tenantId, result.ok, result.ok ? null : result.details],
      );

      return reply.send(result);
    },
  );

  // ─── POST /compliance/fbr/test-harness ───────────────────────────────────
  // B-030: Self-serve FBR sandbox testing harness
  // Owner enters sandbox creds, server submits canonical test invoices
  // (B2C, B2B, refund), shows results with latency and parsed QR
  fastify.post<{
    Body: {
      outlet_id: string;
      authority_code: string;
      sandbox_registration_number?: string;
      sandbox_api_key?: string;
      sandbox_api_secret?: string;
    };
  }>("/fbr/test-harness", async (req, reply) => {
    const tenantId: string = (req as any).user.tenant_id;
    const {
      outlet_id,
      authority_code,
      sandbox_registration_number,
      sandbox_api_key,
      sandbox_api_secret,
    } = req.body;
    const pool = getPool();

    // If sandbox credentials provided, temporarily use them; otherwise use stored config
    let creds: any;
    if (sandbox_registration_number && sandbox_api_key) {
      creds = {
        authority_code,
        registration_number: sandbox_registration_number,
        api_key: sandbox_api_key,
        api_secret: sandbox_api_secret,
        use_sandbox: true,
      };
    } else {
      const { rows: ota } = await pool.query<any>(
        `
        SELECT * FROM outlet_tax_authorities
        WHERE tenant_id = $1 AND outlet_id = $2 AND authority_code = $3
      `,
        [tenantId, outlet_id, authority_code],
      );

      if (!ota.length) {
        return reply
          .code(404)
          .send({ error: "outlet_authority_not_configured" });
      }

      creds = {
        authority_code: ota[0].authority_code,
        registration_number: ota[0].registration_number,
        api_key: ota[0].encrypted_api_key, // TODO: decrypt in production
        api_secret: ota[0].encrypted_api_secret,
        use_sandbox: true, // Force sandbox for test harness
      };
    }

    const { FbrAdapter } = await import("@pos/tax-engine");

    // Canonical test scenarios
    const scenarios = [
      {
        type: "B2C",
        description: "Standard B2C sale (no customer NTN)",
        invoice: {
          invoice_ref_no: `TEST-B2C-${Date.now()}`,
          invoice_date: new Date().toISOString(),
          buyer_ntn: null,
          buyer_name: "Walk-in Customer",
          items: [
            {
              item_name: "Chicken Biryani",
              quantity: 2,
              unit_price: 450.0,
              total_amount: 900.0,
              gst_rate: 0.0,
              gst_amount: 0.0,
            },
          ],
          total_amount: 900.0,
          gst_amount: 0.0,
          service_charge: 0.0,
          discount: 0.0,
          net_amount: 900.0,
        },
      },
      {
        type: "B2B",
        description: "B2B sale with customer NTN",
        invoice: {
          invoice_ref_no: `TEST-B2B-${Date.now()}`,
          invoice_date: new Date().toISOString(),
          buyer_ntn: "1234567-8",
          buyer_name: "ABC Corporation",
          items: [
            {
              item_name: "Corporate Catering Package",
              quantity: 1,
              unit_price: 15000.0,
              total_amount: 15000.0,
              gst_rate: 16.0,
              gst_amount: 2400.0,
            },
          ],
          total_amount: 15000.0,
          gst_amount: 2400.0,
          service_charge: 0.0,
          discount: 0.0,
          net_amount: 17400.0,
        },
      },
      {
        type: "REFUND",
        description: "Refund/credit note",
        invoice: {
          invoice_ref_no: `TEST-REFUND-${Date.now()}`,
          invoice_date: new Date().toISOString(),
          buyer_ntn: null,
          buyer_name: "Walk-in Customer",
          is_refund: true,
          original_invoice_ref: "TEST-B2C-ORIGINAL",
          items: [
            {
              item_name: "Chicken Biryani",
              quantity: -1,
              unit_price: 450.0,
              total_amount: -450.0,
              gst_rate: 0.0,
              gst_amount: 0.0,
            },
          ],
          total_amount: -450.0,
          gst_amount: 0.0,
          service_charge: 0.0,
          discount: 0.0,
          net_amount: -450.0,
        },
      },
    ];

    const results = [];

    for (const scenario of scenarios) {
      const startTime = Date.now();
      try {
        const result = await FbrAdapter.submitInvoice(creds, scenario.invoice);
        const latency = Date.now() - startTime;

        results.push({
          type: scenario.type,
          description: scenario.description,
          success: result.ok,
          latency_ms: latency,
          response: result.ok
            ? {
                invoice_number: result.invoice_number,
                qr_code: result.qr_code,
                qr_signature: result.qr_signature,
              }
            : null,
          error: result.ok ? null : result.error,
        });
      } catch (error: any) {
        const latency = Date.now() - startTime;
        results.push({
          type: scenario.type,
          description: scenario.description,
          success: false,
          latency_ms: latency,
          response: null,
          error: error.message || "Unknown error",
        });
      }
    }

    const allPassed = results.every((r) => r.success);

    // Log test harness execution
    await pool.query(
      `
      INSERT INTO compliance_audit_log (tenant_id, flag_name, new_value, changed_by, reason)
      VALUES ($1, 'fbr_test_harness_run', $2, $3, $4)
    `,
      [
        tenantId,
        allPassed,
        (req as any).user.sub,
        `Test harness executed for outlet ${outlet_id}`,
      ],
    );

    return reply.send({
      all_passed: allPassed,
      results,
      ready_for_production: allPassed,
    });
  });

  // ─── POST /compliance/fbr/switch-to-production ───────────────────────────
  // B-030: One-click switch from sandbox to production after test harness passes
  fastify.post<{
    Body: { outlet_id: string; authority_code: string };
  }>("/fbr/switch-to-production", async (req, reply) => {
    const tenantId: string = (req as any).user.tenant_id;
    const { outlet_id, authority_code } = req.body;
    const pool = getPool();

    const { rows: ota } = await pool.query<any>(
      `
      SELECT * FROM outlet_tax_authorities
      WHERE tenant_id = $1 AND outlet_id = $2 AND authority_code = $3
    `,
      [tenantId, outlet_id, authority_code],
    );

    if (!ota.length) {
      return reply
        .code(404)
        .send({ error: "outlet_authority_not_configured" });
    }

    // Switch from sandbox to production
    await pool.query(
      `
      UPDATE outlet_tax_authorities
      SET use_sandbox = false, is_enabled = true, updated_at = now()
      WHERE id = $1 AND tenant_id = $2
    `,
      [ota[0].id, tenantId],
    );

    // Audit log
    await pool.query(
      `
      INSERT INTO compliance_audit_log (tenant_id, flag_name, new_value, changed_by, reason)
      VALUES ($1, 'fbr_production_enabled', true, $2, $3)
    `,
      [
        tenantId,
        (req as any).user.sub,
        `Switched outlet ${outlet_id} to FBR production mode`,
      ],
    );

    return reply.send({
      ok: true,
      message: "Outlet switched to FBR production mode",
    });
  });

  // ─── GET /compliance/flags (superadmin or owner) ──────────────────────────
  fastify.get("/flags", async (req, reply) => {
    const tenantId: string = (req as any).user.tenant_id;
    const pool = getPool();

    const { rows: overrides } = await pool.query<any>(
      `
      SELECT feature_key, is_enabled, set_at, reason
      FROM client_feature_overrides
      WHERE client_id = $1
      ORDER BY feature_key
    `,
      [tenantId],
    );

    return reply.send({ overrides });
  });

  // ─── PATCH /compliance/flags/:flag (superadmin only) ─────────────────────
  fastify.patch<{
    Params: { flag: string };
    Body: { is_enabled: boolean; reason?: string };
  }>(
    "/flags/:flag",
    {
      preHandler: async (req, reply) => {
        const role = (req as any).user?.role;
        if (!["superadmin", "owner"].includes(role)) {
          return reply
            .code(403)
            .send({
              error: "Only superadmin or owner can modify feature flags",
            });
        }
      },
    },
    async (req, reply) => {
      const tenantId: string = (req as any).user.tenant_id;
      const actorId: string = (req as any).user.sub;
      const { flag } = req.params;
      const { is_enabled, reason } = req.body;
      const pool = getPool();

      await pool.query(
        `
        INSERT INTO client_feature_overrides (client_id, feature_key, is_enabled, set_by, reason)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (client_id, feature_key)
        DO UPDATE SET is_enabled = EXCLUDED.is_enabled, set_by = EXCLUDED.set_by,
                      reason = EXCLUDED.reason, set_at = now()
      `,
        [tenantId, flag, is_enabled, actorId, reason ?? null],
      );

      const COMPLIANCE_FLAGS = [
        "fbr_compliance",
        "pra_compliance",
        "srb_compliance",
        "kpra_compliance",
        "bra_compliance",
      ];
      if (COMPLIANCE_FLAGS.includes(flag)) {
        await pool.query(
          `
          INSERT INTO compliance_audit_log (tenant_id, flag_name, new_value, changed_by, reason)
          VALUES ($1, $2, $3, $4, $5)
        `,
          [tenantId, flag, is_enabled, actorId, reason ?? null],
        );
      }

      return reply.send({ ok: true, flag, is_enabled });
    },
  );
};

export default complianceRoutes;
