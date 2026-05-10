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
          u.display_name as name,
          o.name as outlet_name,
          s.started_at
        FROM user_shift_sessions s
        JOIN users u ON u.id = s.user_id
        JOIN outlets o ON o.id = s.outlet_id
        WHERE s.tenant_id = $1 AND s.ended_at IS NULL
      `,
        [tenantId],
      );

      return { staff: rows };
    } catch (err: any) {
      req.log.error({ err }, "Failed to fetch active shifts");
      return reply.code(500).send({ error: "Internal Server Error" });
    }
  });
};

export default shiftsRoutes;
