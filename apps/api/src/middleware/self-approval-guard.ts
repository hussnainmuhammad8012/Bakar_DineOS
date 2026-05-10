/**
 * Phase 2 — self-approval prevention (operational guide §4.6).
 * Use on approval-style routes with body.approved_by; void uses pin_override row checks.
 */
import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { isSelfApprovalGuardEnabled } from "@pos/auth";
import { auditWrite } from "./audit-write.ts";
import { outletScopeStr } from "./auth.ts";
import { withTenant } from "@pos/db/client";
import { routeAuditorPriorityFlags } from "../services/auditor-flag-router.ts";

export async function emitSelfApprovalBlockedAudit(
  request: FastifyRequest,
  opts: {
    tenantId: string;
    userId: string;
    outletId?: string;
    resourceType?: string;
    resourceId?: string;
    metadata?: Record<string, unknown>;
  },
): Promise<void> {
  const u = request.authUser;
  const role = u?.roleKeys[0] ?? "cashier";
  const scope = u ? outletScopeStr(u.outletScope) : "all";

  await withTenant(
    opts.tenantId,
    opts.userId,
    role,
    scope,
    async (db) => {
      await auditWrite(db, {
        tenant_id: opts.tenantId,
        actor_type: "user",
        actor_id: opts.userId,
        outlet_id: opts.outletId,
        module: "rbac",
        action: "self_approval_blocked",
        resource_type: opts.resourceType,
        resource_id: opts.resourceId,
        metadata: opts.metadata,
        ip_address: request.ip,
        user_agent: request.headers["user-agent"] as string | undefined,
        device_id: request.authUser?.deviceId,
        request_id: typeof request.id === "string" ? request.id : undefined,
      });
    },
  );
  await routeAuditorPriorityFlags({
    tenantId: opts.tenantId,
    action: "self_approval_blocked",
    module: "rbac",
    resourceId: opts.resourceId,
    metadata: opts.metadata,
  });
}

/** Fastify preHandler: blocks when auth user === body.approved_by */
export function registerSelfApprovalGuard(fastify: FastifyInstance): void {
  fastify.addHook(
    "preHandler",
    async (request: FastifyRequest, reply: FastifyReply) => {
      if (!isSelfApprovalGuardEnabled()) return;

      const cfg = request.routeOptions?.config as
        | { enforceSelfApprovalGuard?: boolean }
        | undefined;
      if (!cfg?.enforceSelfApprovalGuard) return;

      const body = request.body as Record<string, unknown> | undefined;
      const approvedBy = body?.["approved_by"] as string | undefined;
      if (!approvedBy || !request.authUser) return;

      if (request.authUser.id === approvedBy) {
        try {
          await emitSelfApprovalBlockedAudit(request, {
            tenantId: request.authUser.tenantId,
            userId: request.authUser.id,
            metadata: {
              route: request.routerPath,
              approved_by: approvedBy,
            },
          });
        } catch (err) {
          request.log.error({ err }, "self_approval_blocked audit failed");
        }
        return reply.code(403).send({
          error: {
            code: "SELF_APPROVAL_FORBIDDEN",
            message: "Approver cannot be the same as the acting user.",
          },
        });
      }
    },
  );
}
