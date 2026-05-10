/**
 * apps/api/src/middleware/audit-hook.ts
 *
 * B-015 — Automatic audit logging hook for mutation routes.
 *
 * Usage — set `config.audit` on any route definition to have every
 * successful response automatically written to audit_logs:
 *
 *   fastify.post('/some-resource', {
 *     config: {
 *       audit: {
 *         module: 'inventory',
 *         action: 'inventory:adjustment',
 *         resourceType: 'ingredient',
 *       },
 *     },
 *   }, handler);
 *
 * The hook fires in `onSend` (after the handler has produced a successful
 * response) so it never blocks the request and never fires on errors.
 *
 * Implementation notes:
 *   - Only writes for HTTP methods that mutate state: POST, PUT, PATCH, DELETE.
 *   - Only writes when the response status code is < 400.
 *   - Uses the pg.Pool directly (not Drizzle) because onSend runs outside the
 *     withTenant transaction boundary. Audit entries from this hook are
 *     therefore committed independently.
 *   - resource_id is extracted from the route params `:id` when available.
 *   - actor_id comes from request.authUser.id (set by auth middleware).
 */
import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { writeAuditLog } from "@pos/auth";
import { getPool } from "@pos/db/client";
import { logger } from "@pos/logger";

/** Configuration object placed on the route's `config.audit` key. */
export interface RouteAuditConfig {
  /** Module name, e.g. 'orders', 'inventory', 'users'. */
  module: string;
  /** Action string, e.g. 'order:void', 'user:create'. */
  action: string;
  /** Resource type for the audit row, e.g. 'order', 'user'. */
  resourceType: string;
  /**
   * Optional static resource_id. When omitted the hook will attempt to
   * read it from `request.params.id`.
   */
  resourceId?: string;
}

/** Extend Fastify's RouteConfig type to include our audit field. */
declare module "fastify" {
  interface FastifyContextConfig {
    audit?: RouteAuditConfig;
  }
}

const MUTATION_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Register the auto-audit onSend hook globally.
 * Call this once inside buildServer() after registering routes.
 *
 * When `FF_TRANSACTIONAL_AUDIT=true`, the onSend hook is not registered —
 * mutations must call `auditWrite()` inside `withTenant()` instead.
 */
export function registerAuditHook(fastify: FastifyInstance): void {
  if (process.env["FF_TRANSACTIONAL_AUDIT"] === "true") {
    return;
  }

  fastify.addHook(
    "onSend",
    async (
      request: FastifyRequest,
      reply: FastifyReply,
      _payload: unknown,
    ) => {
      // Only act on mutating methods.
      if (!MUTATION_METHODS.has(request.method)) return;

      // Only act on successful responses.
      const statusCode = reply.statusCode;
      if (statusCode >= 400) return;

      // Only act when the route has declared audit config.
      const auditConfig = (request.routeOptions?.config as any)
        ?.audit as RouteAuditConfig | undefined;
      if (!auditConfig) return;

      // authUser may be absent on public routes (should never happen for
      // mutating routes, but guard defensively).
      const authUser = (request as any).authUser as
        | { id: string; tenantId: string }
        | undefined;
      if (!authUser) return;

      const resourceId =
        auditConfig.resourceId ??
        ((request.params as Record<string, string>)["id"] || "unknown");

      try {
        const pool = getPool();
        await writeAuditLog(pool, {
          tenant_id: authUser.tenantId,
          actor_type: "user",
          actor_id: authUser.id,
          module: auditConfig.module,
          action: auditConfig.action,
          resource_type: auditConfig.resourceType,
          resource_id: resourceId,
          ip_address: request.ip,
          user_agent: request.headers["user-agent"],
          request_id: request.id as string,
        } as any);
      } catch (err) {
        // Audit failures must never crash the request — log and continue.
        logger.error(
          { err, action: auditConfig.action },
          "[audit-hook] Failed to write automatic audit log entry",
        );
      }
    },
  );
}
