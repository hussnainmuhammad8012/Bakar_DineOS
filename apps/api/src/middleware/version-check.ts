/**
 * Order optimistic-locking middleware.
 * Rejects writes when incoming version != DB version (409 conflict).
 */
import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { getPool } from "@pos/db/client";

export function registerVersionCheck(fastify: FastifyInstance): void {
  fastify.addHook(
    "preHandler",
    async (request: FastifyRequest, reply: FastifyReply) => {
      const cfg = request.routeOptions?.config as
        | { enforceVersionCheck?: boolean }
        | undefined;
      if (!cfg?.enforceVersionCheck) return;

      const orderId = (request.params as Record<string, string>)?.["id"];
      const body = request.body as Record<string, unknown> | undefined;
      const incomingVersion = body?.["version"] as number | undefined;
      if (!orderId || incomingVersion === undefined) return;

      const pool = getPool();
      const { rows } = await pool.query(
        "SELECT version FROM orders WHERE id = $1",
        [orderId],
      );
      if (rows.length === 0) {
        return reply.code(404).send({
          error: { code: "ORDER_NOT_FOUND", message: "Order does not exist." },
        });
      }

      const dbVersion = rows[0].version as number;
      if (dbVersion !== incomingVersion) {
        return reply.code(409).send({
          error: {
            code: "VERSION_CONFLICT",
            message: `Order was modified by another user. Expected version ${incomingVersion}, found ${dbVersion}.`,
            expected: incomingVersion,
            actual: dbVersion,
          },
        });
      }
    },
  );
}
