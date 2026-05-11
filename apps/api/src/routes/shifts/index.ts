import type { FastifyPluginAsync } from "fastify";
import { getPool } from "@pos/db/client";

const shiftsRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/active", async (req, reply) => {
    const { tenantId } = req.authUser;
    if (!tenantId) return reply.code(401).send({ error: "UNAUTHORIZED" });

    const pool = getPool();
    try {
      const { rows } = await pool.query(
        `
        SELECT
          s.id,
          s.user_id,
          u.display_name as user_name,
          o.id as outlet_id,
          o.name as outlet_name,
          s.started_at,
          s.ended_at,
          (u.role_keys->>0) as role
        FROM user_shift_sessions s
        JOIN users u ON u.id = s.user_id
        JOIN outlets o ON o.id = s.outlet_id
        WHERE s.tenant_id = $1 AND s.ended_at IS NULL
        ORDER BY s.started_at DESC
      `,
        [tenantId],
      );

      return { staff: rows };
    } catch (err: any) {
      req.log.error({ err }, "Failed to fetch active shifts");
      return reply.code(500).send({ error: "Internal Server Error" });
    }
  });

  fastify.post("/:id/end", async (req, reply) => {
    const { tenantId } = req.authUser;
    const { id } = req.params as { id: string };
    const pool = getPool();

    const { rowCount } = await pool.query(
      `UPDATE user_shift_sessions
       SET ended_at = now(), updated_at = now()
       WHERE id = $1 AND tenant_id = $2 AND ended_at IS NULL`,
      [id, tenantId],
    );
    if (rowCount === 0) return reply.code(404).send({ error: "Shift not found or already ended" });
    return { ended: true };
  });
};

export default shiftsRoutes;
