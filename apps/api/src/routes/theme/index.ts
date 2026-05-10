/**
 * apps/api/src/routes/theme/index.ts
 *
 * Part 15.4 — Theme Configuration System API
 */
import type { FastifyPluginAsync } from "fastify";
import { getPool } from "@pos/db/client";

const themeRoutes: FastifyPluginAsync = async (fastify) => {
  // GET /api/v1/theme/effective
  // Resolution order: User preference -> Outlet override -> Tenant default -> Platform default
  fastify.get("/effective", async (req, reply) => {
    const { tenantId: tenant_id, id: user_id } = req.authUser;
    const outlet_id = (req as any).headers["x-outlet-id"];
    const pool = getPool();

    const { rows } = await pool.query(
      `
      SELECT scope, outlet_id, user_id, mode, primary_color_hex, accent_color_hex, brand_logo_url, receipt_header_logo_url, custom_overrides
      FROM theme_configs
      WHERE tenant_id = $1
        AND (
          scope = 'tenant_default'
          OR (scope = 'outlet_override' AND outlet_id = $2)
          OR (scope = 'user_preference' AND user_id = $3)
        )
    `,
      [tenant_id, outlet_id || null, user_id],
    );

    let effective = {
      mode: "system",
      primary_color_hex: "#0F766E",
      accent_color_hex: "#16A34A",
      brand_logo_url: null as string | null,
      receipt_header_logo_url: null as string | null,
      custom_overrides: {} as Record<string, unknown>,
    };

    const tenantDefault = rows.find((r: any) => r.scope === "tenant_default");
    if (tenantDefault) effective = { ...effective, ...tenantDefault };

    const outletOverride = rows.find((r: any) => r.scope === "outlet_override");
    if (outletOverride) effective = { ...effective, ...outletOverride };

    const userPref = rows.find((r: any) => r.scope === "user_preference");
    if (userPref) {
      effective.mode = userPref.mode || effective.mode;
    }

    return reply.send({ success: true, data: effective });
  });

  // PUT /api/v1/theme
  fastify.put("/", async (req, reply) => {
    const { tenantId: tenant_id } = req.authUser;
    const {
      mode,
      primary_color_hex,
      accent_color_hex,
      brand_logo_url,
      receipt_header_logo_url,
    } = req.body as any;
    const pool = getPool();

    await pool.query(
      `
      INSERT INTO theme_configs (tenant_id, scope, mode, primary_color_hex, accent_color_hex, brand_logo_url, receipt_header_logo_url)
      VALUES ($1, 'tenant_default', $2, $3, $4, $5, $6)
      ON CONFLICT (tenant_id, scope) WHERE scope = 'tenant_default'
      DO UPDATE SET
        mode = EXCLUDED.mode,
        primary_color_hex = EXCLUDED.primary_color_hex,
        accent_color_hex = EXCLUDED.accent_color_hex,
        brand_logo_url = EXCLUDED.brand_logo_url,
        receipt_header_logo_url = EXCLUDED.receipt_header_logo_url,
        updated_at = now()
    `,
      [
        tenant_id,
        mode,
        primary_color_hex,
        accent_color_hex,
        brand_logo_url,
        receipt_header_logo_url,
      ],
    );

    return reply.send({ success: true });
  });
};

export default themeRoutes;
