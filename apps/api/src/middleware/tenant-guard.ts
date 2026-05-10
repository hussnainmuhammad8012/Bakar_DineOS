/**
 * TRANSFORMATION_PLAN Phase 1 — tenant context guard (GAP-071).
 *
 * Ensures authenticated tenant API traffic carries a non-empty tenant id on the
 * JWT. This does not replace per-route `withTenant()` (RLS session vars); it
 * blocks obviously broken tokens early and documents the tenant boundary.
 */
import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { withTenant, type TenantFn } from "@pos/db/client";
import { outletScopeStr } from "./auth.ts";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

declare module "fastify" {
  interface FastifyRequest {
    /** Bound tenant wrapper — auto-fills auth context. Eliminates per-route manual withTenant() calls. */
    withTenant: <T>(fn: TenantFn<T>) => Promise<T>;
  }
}

function isTenantApiPath(url: string): boolean {
  return url.startsWith("/api/v1/");
}

function shouldSkipTenantGuard(url: string): boolean {
  if (url === "/health" || url === "/ready") return true;
  if (url.startsWith("/api/superadmin/")) return true;
  if (url.startsWith("/api/v1/auth/")) return true;
  if (url.startsWith("/api/v1/webhooks/")) return true;
  return false;
}

export function registerTenantGuard(fastify: FastifyInstance): void {
  fastify.addHook(
    "preHandler",
    async (request: FastifyRequest, reply: FastifyReply) => {
      const path = request.routerPath ?? request.url.split("?")[0] ?? "";

      if (!isTenantApiPath(path) || shouldSkipTenantGuard(path)) {
        return;
      }

      const user = request.authUser;
      if (!user) {
        return;
      }

      const tid = user.tenantId;
      if (!tid || !UUID_RE.test(tid)) {
        return reply.code(403).send({
          error: {
            code: "TENANT_CONTEXT_INVALID",
            message: "Request is missing a valid tenant context",
          },
        });
      }

      // Bind withTenant to auth context so routes never have to import it manually.
      const scope = outletScopeStr(user.outletScope);
      request.withTenant = <T>(fn: TenantFn<T>) =>
        withTenant(tid, user.id, user.roleKeys[0] ?? "unknown", scope, fn);
    },
  );
}
