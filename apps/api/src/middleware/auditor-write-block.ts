/**
 * Phase 2 — Auditor role is read-only except POST /api/v1/audit-flags.
 */
import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { isAuditorWriteBlockEnabled } from "@pos/auth";

function skipPath(path: string): boolean {
  if (path === "/health" || path === "/ready") return true;
  if (path.startsWith("/api/superadmin/")) return true;
  if (path.startsWith("/api/v1/auth/")) return true;
  if (path.startsWith("/api/v1/webhooks/")) return true;
  return false;
}

function isReadMethod(m: string): boolean {
  return m === "GET" || m === "HEAD" || m === "OPTIONS";
}

/** POST /api/v1/audit-flags (and trailing slash) allowed for auditors. */
function isAuditFlagsPost(path: string, method: string): boolean {
  if (method !== "POST") return false;
  return path === "/api/v1/audit-flags" || path === "/api/v1/audit-flags/";
}

export function registerAuditorWriteBlock(fastify: FastifyInstance): void {
  fastify.addHook(
    "preHandler",
    async (request: FastifyRequest, reply: FastifyReply) => {
      if (!isAuditorWriteBlockEnabled()) return;

      const path = request.routerPath ?? request.url.split("?")[0] ?? "";
      if (skipPath(path)) return;

      const user = request.authUser;
      if (!user?.roleKeys?.includes("auditor")) return;

      if (isReadMethod(request.method)) return;
      if (isAuditFlagsPost(path, request.method)) return;

      return reply.code(403).send({
        error: {
          code: "AUDITOR_READ_ONLY",
          message: "Auditor role cannot perform this write operation.",
        },
      });
    },
  );
}
