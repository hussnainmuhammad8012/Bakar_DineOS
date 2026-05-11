import type { FastifyPluginAsync } from "fastify";
import { getPool } from "@pos/db/client";
import { CreateExpenseSchema, UpdateExpenseSchema, CreateExpenseCategorySchema } from "@pos/validators/api/expenses";
import { randomUUID } from "crypto";

const expensesRoutes: FastifyPluginAsync = async (fastify) => {
  // List expenses
  fastify.get("/", async (request, reply) => {
    const { tenantId } = request.authUser;
    const { outlet_id, from, to, limit = "50", offset = "0" } = request.query as Record<string, string>;

    const pool = getPool();
    let sql = `
      SELECT e.id, e.outlet_id, e.business_day_id, e.description, e.amount_pkr, e.receipt_url,
             e.occurred_at, e.created_at, e.recorded_by,
             ec.name as category_name, ec.id as category_id
      FROM expenses e
      LEFT JOIN expense_categories ec ON ec.id = e.category_id
      WHERE e.tenant_id = $1
    `;
    const params: any[] = [tenantId];
    let paramIdx = 2;

    if (outlet_id) {
      sql += ` AND e.outlet_id = $${paramIdx++}`;
      params.push(outlet_id);
    }
    if (from) {
      sql += ` AND e.occurred_at >= $${paramIdx++}`;
      params.push(from);
    }
    if (to) {
      sql += ` AND e.occurred_at <= $${paramIdx++}`;
      params.push(to);
    }
    sql += ` ORDER BY e.occurred_at DESC LIMIT $${paramIdx++} OFFSET $${paramIdx++}`;
    params.push(parseInt(limit), parseInt(offset));

    const { rows } = await pool.query(sql, params);
    return { data: rows };
  });

  // Create expense
  fastify.post("/", async (request, reply) => {
    const { tenantId, id: userId } = request.authUser;
    const body = CreateExpenseSchema.parse(request.body);

    const pool = getPool();
    const id = randomUUID();
    await pool.query(
      `INSERT INTO expenses (id, tenant_id, outlet_id, business_day_id, category_id, description, amount_pkr, receipt_url, recorded_by, occurred_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, COALESCE($10, now()))`,
      [id, tenantId, body.outlet_id, body.business_day_id, body.category_id ?? null, body.description, body.amount_pkr, body.receipt_url ?? null, userId, body.occurred_at ?? null],
    );
    return reply.code(201).send({ id });
  });

  // Update expense
  fastify.patch("/:id", async (request, reply) => {
    const { tenantId } = request.authUser;
    const { id } = request.params as { id: string };
    const body = UpdateExpenseSchema.parse(request.body);

    const pool = getPool();
    const { rowCount } = await pool.query(
      `UPDATE expenses SET
        category_id = COALESCE($1, category_id),
        description = COALESCE($2, description),
        amount_pkr = COALESCE($3, amount_pkr),
        receipt_url = COALESCE($4, receipt_url),
        occurred_at = COALESCE($5, occurred_at),
        updated_at = now()
      WHERE id = $6 AND tenant_id = $7`,
      [body.category_id ?? null, body.description ?? null, body.amount_pkr ?? null, body.receipt_url ?? null, body.occurred_at ?? null, id, tenantId],
    );
    if (rowCount === 0) return reply.code(404).send({ error: "Expense not found" });
    return { success: true };
  });

  // Delete expense
  fastify.delete("/:id", async (request, reply) => {
    const { tenantId } = request.authUser;
    const { id } = request.params as { id: string };
    const pool = getPool();
    const { rowCount } = await pool.query(
      `DELETE FROM expenses WHERE id = $1 AND tenant_id = $2`,
      [id, tenantId],
    );
    if (rowCount === 0) return reply.code(404).send({ error: "Expense not found" });
    return { success: true };
  });

  // List categories
  fastify.get("/categories", async (request) => {
    const { tenantId } = request.authUser;
    const pool = getPool();
    const { rows } = await pool.query(
      `SELECT id, name, is_active, created_at FROM expense_categories WHERE tenant_id = $1 AND is_active = true ORDER BY name`,
      [tenantId],
    );
    return { data: rows };
  });

  // Create category
  fastify.post("/categories", async (request, reply) => {
    const { tenantId } = request.authUser;
    const body = CreateExpenseCategorySchema.parse(request.body);
    const pool = getPool();
    const id = randomUUID();
    await pool.query(
      `INSERT INTO expense_categories (id, tenant_id, name) VALUES ($1, $2, $3)`,
      [id, tenantId, body.name],
    );
    return reply.code(201).send({ id });
  });
};

export default expensesRoutes;
