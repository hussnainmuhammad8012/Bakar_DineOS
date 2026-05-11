import type { FastifyPluginAsync } from "fastify";
import { getPool } from "@pos/db/client";
import { CreateDiscountRuleSchema, UpdateDiscountRuleSchema } from "@pos/validators/api/promotions";
import { randomUUID } from "crypto";

const promotionsRoutes: FastifyPluginAsync = async (fastify) => {
  // List discount rules
  fastify.get("/", async (request) => {
    const { tenantId } = request.authUser;
    const pool = getPool();
    const { rows } = await pool.query(
      `SELECT id, name, discount_type, value, applies_to_order_types, requires_manager_pin, max_uses_per_day, is_active, created_at
       FROM discount_rules
       WHERE tenant_id = $1
       ORDER BY is_active DESC, name`,
      [tenantId],
    );
    return { data: rows };
  });

  // Create discount rule
  fastify.post("/", async (request, reply) => {
    const { tenantId } = request.authUser;
    const body = CreateDiscountRuleSchema.parse(request.body);
    const pool = getPool();
    const id = randomUUID();
    await pool.query(
      `INSERT INTO discount_rules (id, tenant_id, name, discount_type, value, applies_to_order_types, requires_manager_pin, max_uses_per_day)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [id, tenantId, body.name, body.discount_type, body.value, body.applies_to_order_types, body.requires_manager_pin, body.max_uses_per_day ?? null],
    );
    return reply.code(201).send({ id });
  });

  // Update discount rule
  fastify.patch("/:id", async (request, reply) => {
    const { tenantId } = request.authUser;
    const { id } = request.params as { id: string };
    const body = UpdateDiscountRuleSchema.parse(request.body);
    const pool = getPool();
    const { rowCount } = await pool.query(
      `UPDATE discount_rules SET
        name = COALESCE($1, name),
        discount_type = COALESCE($2, discount_type),
        value = COALESCE($3, value),
        applies_to_order_types = COALESCE($4, applies_to_order_types),
        requires_manager_pin = COALESCE($5, requires_manager_pin),
        max_uses_per_day = COALESCE($6, max_uses_per_day),
        is_active = COALESCE($7, is_active),
        updated_at = now()
      WHERE id = $8 AND tenant_id = $9`,
      [
        body.name ?? null,
        body.discount_type ?? null,
        body.value ?? null,
        body.applies_to_order_types ?? null,
        body.requires_manager_pin ?? null,
        body.max_uses_per_day ?? null,
        body.is_active ?? null,
        id,
        tenantId,
      ],
    );
    if (rowCount === 0) return reply.code(404).send({ error: "Discount rule not found" });
    return { success: true };
  });

  // Delete discount rule
  fastify.delete("/:id", async (request, reply) => {
    const { tenantId } = request.authUser;
    const { id } = request.params as { id: string };
    const pool = getPool();
    const { rowCount } = await pool.query(
      `DELETE FROM discount_rules WHERE id = $1 AND tenant_id = $2`,
      [id, tenantId],
    );
    if (rowCount === 0) return reply.code(404).send({ error: "Discount rule not found" });
    return { success: true };
  });
};

export default promotionsRoutes;
