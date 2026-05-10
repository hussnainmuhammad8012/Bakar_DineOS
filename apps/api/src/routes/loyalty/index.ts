import type { FastifyPluginAsync } from "fastify";
import { getPool } from "@pos/db/client";

const loyaltyRoutes: FastifyPluginAsync = async (fastify) => {
  // ─── Campaigns ────────────────────────────────────────────────────────────
  fastify.get("/campaigns", async (req, reply) => {
    const tenantId: string =
      (req as any).user?.tenant_id ?? (req as any).authUser?.tenantId;
    const pool = getPool();
    const { rows } = await pool.query(
      `
      SELECT * FROM marketing_campaigns
      WHERE tenant_id = $1
      ORDER BY created_at DESC
    `,
      [tenantId],
    );
    return reply.send({ data: rows });
  });

  fastify.post("/campaigns", async (req, reply) => {
    const authUser = (req as any).user || (req as any).authUser;
    const tenantId: string = authUser?.tenant_id || authUser?.tenantId;
    const body: any = req.body;
    const pool = getPool();

    const { rows } = await pool.query(
      `
      INSERT INTO marketing_campaigns (
        tenant_id, name, channel, segment_rules, message_template, scheduled_at, status, created_by
      )
      VALUES ($1, $2, $3, $4, $5, $6, 'draft', $7)
      RETURNING *
    `,
      [
        tenantId,
        body.name,
        body.channel,
        JSON.stringify(body.segment_rules),
        body.message_template,
        body.scheduled_at || null,
        authUser?.id,
      ],
    );
    return reply.code(201).send(rows[0]);
  });

  // ─── Customers ────────────────────────────────────────────────────────────
  fastify.get("/customers", async (req, reply) => {
    const tenantId: string =
      (req as any).user?.tenant_id ?? (req as any).authUser?.tenantId;
    const { q } = (req as any).query;
    const pool = getPool();

    let query = "SELECT * FROM customers WHERE tenant_id = $1";
    const params: any[] = [tenantId];

    if (q) {
      query += " AND (name ILIKE $2 OR phone ILIKE $2)";
      params.push(`%${q}%`);
    }
    query += " ORDER BY created_at DESC LIMIT 50";

    const { rows } = await pool.query(query, params);
    return reply.send({ data: rows });
  });

  // ─── Loyalty Program ──────────────────────────────────────────────────────
  fastify.get("/programs", async (req, reply) => {
    const tenantId: string =
      (req as any).user?.tenant_id ?? (req as any).authUser?.tenantId;
    const pool = getPool();
    const { rows } = await pool.query(
      `
      SELECT * FROM loyalty_programs WHERE tenant_id = $1
    `,
      [tenantId],
    );
    return reply.send({ data: rows });
  });

  fastify.post("/programs", async (req, reply) => {
    const tenantId: string =
      (req as any).user?.tenant_id ?? (req as any).authUser?.tenantId;
    const body: any = req.body;
    const pool = getPool();
    const { rows } = await pool.query(
      `
      INSERT INTO loyalty_programs (tenant_id, name, points_per_pkr, pkr_per_point, min_redeem_points, expiry_days, is_active)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `,
      [
        tenantId,
        body.name,
        body.points_per_pkr,
        body.pkr_per_point,
        body.min_redeem_points,
        body.expiry_days || null,
        body.is_active ?? true,
      ],
    );
    return reply.code(201).send(rows[0]);
  });

  fastify.patch("/programs/:id", async (req, reply) => {
    const tenantId: string =
      (req as any).user?.tenant_id ?? (req as any).authUser?.tenantId;
    const { id } = (req as any).params;
    const body: any = req.body;
    const pool = getPool();
    const { rows } = await pool.query(
      `
      UPDATE loyalty_programs
      SET name = $1, points_per_pkr = $2, pkr_per_point = $3, min_redeem_points = $4, expiry_days = $5, is_active = $6, updated_at = now()
      WHERE id = $7 AND tenant_id = $8
      RETURNING *
    `,
      [
        body.name,
        body.points_per_pkr,
        body.pkr_per_point,
        body.min_redeem_points,
        body.expiry_days || null,
        body.is_active,
        id,
        tenantId,
      ],
    );
    return reply.send(rows[0]);
  });

  // ─── Loyalty Tiers ────────────────────────────────────────────────────────
  fastify.get("/tiers", async (req, reply) => {
    const tenantId: string =
      (req as any).user?.tenant_id ?? (req as any).authUser?.tenantId;
    const pool = getPool();
    const { rows } = await pool.query(
      `
      SELECT * FROM loyalty_tiers WHERE tenant_id = $1 ORDER BY min_points ASC
    `,
      [tenantId],
    );
    return reply.send({ data: rows });
  });

  fastify.post("/tiers/bulk", async (req, reply) => {
    const tenantId: string =
      (req as any).user?.tenant_id ?? (req as any).authUser?.tenantId;
    const body: any = req.body;
    const pool = getPool();

    const { rows: programRows } = await pool.query(
      "SELECT id FROM loyalty_programs WHERE tenant_id = $1 LIMIT 1",
      [tenantId],
    );
    if (programRows.length === 0)
      return reply.code(400).send({ message: "No program found" });
    const programId = programRows[0].id;

    await pool.query("DELETE FROM loyalty_tiers WHERE tenant_id = $1", [
      tenantId,
    ]);

    for (const tier of body.tiers) {
      await pool.query(
        `
        INSERT INTO loyalty_tiers (tenant_id, program_id, name, min_points, multiplier)
        VALUES ($1, $2, $3, $4, $5)
      `,
        [tenantId, programId, tier.name, tier.min_points, tier.multiplier],
      );
    }

    return reply.send({ success: true });
  });

  // ─── Loyalty Rewards ──────────────────────────────────────────────────────
  fastify.get("/rewards", async (req, reply) => {
    const tenantId: string =
      (req as any).user?.tenant_id ?? (req as any).authUser?.tenantId;
    const pool = getPool();
    const { rows } = await pool.query(
      `
      SELECT * FROM loyalty_rewards WHERE tenant_id = $1 ORDER BY points_required ASC
    `,
      [tenantId],
    );
    return reply.send({ data: rows });
  });

  fastify.post("/rewards/bulk", async (req, reply) => {
    const tenantId: string =
      (req as any).user?.tenant_id ?? (req as any).authUser?.tenantId;
    const body: any = req.body;
    const pool = getPool();

    const { rows: programRows } = await pool.query(
      "SELECT id FROM loyalty_programs WHERE tenant_id = $1 LIMIT 1",
      [tenantId],
    );
    if (programRows.length === 0)
      return reply.code(400).send({ message: "No program found" });
    const programId = programRows[0].id;

    await pool.query("DELETE FROM loyalty_rewards WHERE tenant_id = $1", [
      tenantId,
    ]);

    for (const reward of body.rewards) {
      await pool.query(
        `
        INSERT INTO loyalty_rewards (tenant_id, program_id, name, points_required, reward_type, reward_value, menu_item_id)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
      `,
        [
          tenantId,
          programId,
          reward.name,
          reward.points_required,
          reward.reward_type,
          reward.reward_value || 0,
          reward.menu_item_id || null,
        ],
      );
    }

    return reply.send({ success: true });
  });
};

export default loyaltyRoutes;
