import type { FastifyPluginAsync } from "fastify";
import { getPool } from "@pos/db/client";
import { CreateSectionSchema, UpdateSectionSchema, CreateTableSchema, UpdateTableSchema, UpdateTableStatusSchema } from "@pos/validators/api/floor";
import { randomUUID } from "crypto";

const floorRoutes: FastifyPluginAsync = async (fastify) => {
  // ── Sections ─────────────────────────────────────────────────────────────
  fastify.get("/sections", async (request) => {
    const { tenantId } = request.authUser;
    const { outlet_id } = request.query as { outlet_id?: string };
    const pool = getPool();
    const { rows } = await pool.query(
      `SELECT id, outlet_id, name, color_hex, sort_order, is_active
       FROM table_sections
       WHERE tenant_id = $1 AND ($2::uuid IS NULL OR outlet_id = $2::uuid)
       ORDER BY sort_order, name`,
      [tenantId, outlet_id ?? null],
    );
    return { data: rows };
  });

  fastify.post("/sections", async (request, reply) => {
    const { tenantId } = request.authUser;
    const body = CreateSectionSchema.parse(request.body);
    const pool = getPool();
    const id = randomUUID();
    await pool.query(
      `INSERT INTO table_sections (id, tenant_id, outlet_id, name, color_hex, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [id, tenantId, body.outlet_id, body.name, body.color_hex ?? null, body.sort_order],
    );
    return reply.code(201).send({ id });
  });

  fastify.patch("/sections/:id", async (request, reply) => {
    const { tenantId } = request.authUser;
    const { id } = request.params as { id: string };
    const body = UpdateSectionSchema.parse(request.body);
    const pool = getPool();
    const { rowCount } = await pool.query(
      `UPDATE table_sections SET
        name = COALESCE($1, name),
        color_hex = COALESCE($2, color_hex),
        sort_order = COALESCE($3, sort_order),
        updated_at = now()
      WHERE id = $4 AND tenant_id = $5`,
      [body.name ?? null, body.color_hex ?? null, body.sort_order ?? null, id, tenantId],
    );
    if (rowCount === 0) return reply.code(404).send({ error: "Section not found" });
    return { success: true };
  });

  fastify.delete("/sections/:id", async (request, reply) => {
    const { tenantId } = request.authUser;
    const { id } = request.params as { id: string };
    const pool = getPool();
    const { rowCount } = await pool.query(
      `DELETE FROM table_sections WHERE id = $1 AND tenant_id = $2`,
      [id, tenantId],
    );
    if (rowCount === 0) return reply.code(404).send({ error: "Section not found" });
    return { success: true };
  });

  // ── Tables ────────────────────────────────────────────────────────────────
  fastify.get("/tables", async (request) => {
    const { tenantId } = request.authUser;
    const { section_id, outlet_id } = request.query as { section_id?: string; outlet_id?: string };
    const pool = getPool();
    let sql = `
      SELECT t.id, t.section_id, t.name, t.capacity, t.status, t.pos_x, t.pos_y, t.shape, t.is_active,
             s.name as section_name, s.outlet_id
      FROM floor_tables t
      JOIN table_sections s ON s.id = t.section_id
      WHERE t.tenant_id = $1
    `;
    const params: any[] = [tenantId];
    let idx = 2;
    if (section_id) {
      sql += ` AND t.section_id = $${idx++}`;
      params.push(section_id);
    }
    if (outlet_id) {
      sql += ` AND s.outlet_id = $${idx++}`;
      params.push(outlet_id);
    }
    sql += ` ORDER BY s.sort_order, t.name`;
    const { rows } = await pool.query(sql, params);
    return { data: rows };
  });

  fastify.post("/tables", async (request, reply) => {
    const { tenantId } = request.authUser;
    const body = CreateTableSchema.parse(request.body);
    const pool = getPool();
    const id = randomUUID();
    await pool.query(
      `INSERT INTO floor_tables (id, tenant_id, section_id, name, capacity, pos_x, pos_y, shape)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [id, tenantId, body.section_id, body.name, body.capacity, body.pos_x ?? null, body.pos_y ?? null, body.shape],
    );
    return reply.code(201).send({ id });
  });

  fastify.patch("/tables/:id", async (request, reply) => {
    const { tenantId } = request.authUser;
    const { id } = request.params as { id: string };
    const body = UpdateTableSchema.parse(request.body);
    const pool = getPool();
    const { rowCount } = await pool.query(
      `UPDATE floor_tables SET
        name = COALESCE($1, name),
        capacity = COALESCE($2, capacity),
        pos_x = COALESCE($3, pos_x),
        pos_y = COALESCE($4, pos_y),
        shape = COALESCE($5, shape),
        updated_at = now()
      WHERE id = $6 AND tenant_id = $7`,
      [body.name ?? null, body.capacity ?? null, body.pos_x ?? null, body.pos_y ?? null, body.shape ?? null, id, tenantId],
    );
    if (rowCount === 0) return reply.code(404).send({ error: "Table not found" });
    return { success: true };
  });

  fastify.patch("/tables/:id/status", async (request, reply) => {
    const { tenantId } = request.authUser;
    const { id } = request.params as { id: string };
    const body = UpdateTableStatusSchema.parse(request.body);
    const pool = getPool();
    const { rowCount } = await pool.query(
      `UPDATE floor_tables SET status = $1, updated_at = now() WHERE id = $2 AND tenant_id = $3`,
      [body.status, id, tenantId],
    );
    if (rowCount === 0) return reply.code(404).send({ error: "Table not found" });
    return { success: true, status: body.status };
  });

  fastify.delete("/tables/:id", async (request, reply) => {
    const { tenantId } = request.authUser;
    const { id } = request.params as { id: string };
    const pool = getPool();
    const { rowCount } = await pool.query(
      `DELETE FROM floor_tables WHERE id = $1 AND tenant_id = $2`,
      [id, tenantId],
    );
    if (rowCount === 0) return reply.code(404).send({ error: "Table not found" });
    return { success: true };
  });
};

export default floorRoutes;
