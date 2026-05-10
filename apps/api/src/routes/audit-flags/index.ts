/**
 * Phase 2 — Auditor investigative flags (write path exempt from auditor-write-block).
 * Stub: accepts payload for future persistence.
 */
import type { FastifyInstance } from "fastify";
import { z } from "zod";

const BodySchema = z.object({
  flag_type: z.string().min(1),
  resource_type: z.string().optional(),
  resource_id: z.string().optional(),
  notes: z.string().optional(),
});

export default async function auditFlagsRoutes(fastify: FastifyInstance) {
  fastify.post("/", async (request, reply) => {
    const _body = BodySchema.parse(request.body);
    reply.code(202);
    return { accepted: true };
  });
}
