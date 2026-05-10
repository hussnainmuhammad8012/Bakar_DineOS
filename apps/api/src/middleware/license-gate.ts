/**
 * TRANSFORMATION_PLAN Phase 1 — server-side license / feature gate (GAP-074).
 *
 * Env:
 *   FF_LICENSE_GATE_MODE=off | log | enforce   (default: off)
 *
 * Routes opt in via `config.license = { featureKey: string }`.
 */
import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import {
  evaluateFeatureGate,
  getTenantLicenseBlockReason,
} from "@pos/feature-flags/server";

declare module "fastify" {
  interface FastifyContextConfig {
    /** When set, this route requires the feature and an active tenant license. */
    license?: { featureKey: string };
  }
}

function gateMode(): "off" | "log" | "enforce" {
  const m = (process.env["FF_LICENSE_GATE_MODE"] ?? "off").toLowerCase();
  if (m === "log" || m === "enforce") return m;
  return "off";
}

function isTenantApiPath(url: string): boolean {
  return url.startsWith("/api/v1/");
}

function skipLicensePath(url: string): boolean {
  if (url === "/health" || url === "/ready") return true;
  if (url.startsWith("/api/superadmin/")) return true;
  if (url.startsWith("/api/v1/auth/")) return true;
  if (url.startsWith("/api/v1/webhooks/")) return true;
  return false;
}

export function registerLicenseGate(fastify: FastifyInstance): void {
  fastify.addHook(
    "preHandler",
    async (request: FastifyRequest, reply: FastifyReply) => {
      const mode = gateMode();
      if (mode === "off") return;

      const path = request.routerPath ?? request.url.split("?")[0] ?? "";
      if (!isTenantApiPath(path) || skipLicensePath(path)) return;

      const user = request.authUser;
      if (!user) return;

      const licenseCfg = (request.routeOptions?.config as { license?: { featureKey: string } })
        ?.license;
      if (!licenseCfg?.featureKey) return;

      const block = await getTenantLicenseBlockReason(user.tenantId);
      const featureOk = await evaluateFeatureGate(
        user.tenantId,
        licenseCfg.featureKey,
      );

      const wouldDeny =
        block !== null || !featureOk;

      if (!wouldDeny) return;

      const reason =
        block ??
        `feature_disabled:${licenseCfg.featureKey}`;

      if (mode === "log") {
        request.log.warn(
          { tenantId: user.tenantId, reason, featureKey: licenseCfg.featureKey },
          "[license-gate] would reject request (log-only mode)",
        );
        return;
      }

      return reply.code(403).send({
        error: {
          code: "LICENSE_OR_FEATURE_DENIED",
          message: "Subscription or feature gate blocked this request",
          reason,
        },
      });
    },
  );
}
