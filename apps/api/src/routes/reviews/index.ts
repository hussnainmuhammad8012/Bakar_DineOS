import type { FastifyPluginAsync } from "fastify";
import { getPool } from "@pos/db/client";

const reviewsRoutes: FastifyPluginAsync = async (fastify) => {
  // ─── Review Forms ──────────────────────────────────────────────────────────
  fastify.get("/forms", async (req, reply) => {
    const tenantId: string =
      (req as any).user?.tenant_id ?? (req as any).authUser?.tenantId;
    const pool = getPool();
    const { rows } = await pool.query(
      `
      SELECT * FROM review_forms
      WHERE tenant_id = $1
      ORDER BY created_at DESC
    `,
      [tenantId],
    );
    return reply.send({ data: rows });
  });

  fastify.post("/forms", async (req, reply) => {
    const tenantId: string =
      (req as any).user?.tenant_id ?? (req as any).authUser?.tenantId;
    const body: any = req.body;
    const pool = getPool();

    const { rows } = await pool.query(
      `
      INSERT INTO review_forms (tenant_id, name, questions, is_active)
      VALUES ($1, $2, $3, $4)
      RETURNING *
    `,
      [
        tenantId,
        body.name,
        JSON.stringify(body.questions),
        body.is_active ?? true,
      ],
    );

    return reply.code(201).send(rows[0]);
  });

  // ─── Review Responses ─────────────────────────────────────────────────────
  fastify.get("/", async (req, reply) => {
    const tenantId: string =
      (req as any).user?.tenant_id ?? (req as any).authUser?.tenantId;
    const { limit = 50 } = (req as any).query;
    const pool = getPool();

    const { rows } = await pool.query(
      `
      SELECT * FROM review_responses
      WHERE tenant_id = $1
      ORDER BY submitted_at DESC
      LIMIT $2
    `,
      [tenantId, limit],
    );

    return reply.send({ responses: rows });
  });

  fastify.post("/responses", async (req, reply) => {
    const tenantId: string =
      (req as any).user?.tenant_id ?? (req as any).authUser?.tenantId;
    const body: any = req.body;
    const pool = getPool();

    const { rows } = await pool.query(
      `
      INSERT INTO review_responses (
        tenant_id, outlet_id, form_id, order_id, customer_id, overall_rating, answers, comment
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `,
      [
        tenantId,
        body.outlet_id,
        body.form_id,
        body.order_id || null,
        body.customer_id || null,
        body.overall_rating,
        JSON.stringify(body.answers || []),
        body.comment || null,
      ],
    );

    return reply.code(201).send(rows[0]);
  });
};

export default reviewsRoutes;
