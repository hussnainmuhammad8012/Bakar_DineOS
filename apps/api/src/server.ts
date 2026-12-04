/**
 * apps/api/src/server.ts
 *
 * B-023 changes:
 *   - Default port changed to 4000 (was 3000).
 *   - Fastify logger re-enabled (Pino, with pino-pretty in dev).
 *   - /health checks DB (SELECT 1) and Redis (PING).
 *   - /ready is a distinct liveness endpoint (process is up, no dep checks).
 *   - SIGTERM handler: server.close() → close pg pool → close Redis.
 */
import Fastify from "fastify";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import cookie from "@fastify/cookie";

import { registerConventions } from "./middleware/conventions.ts";
import { registerAuthMiddleware } from "./middleware/auth.ts";
import { registerRoutePermissions } from "./middleware/route-permissions.ts";
import { registerRateLimiting } from "./middleware/rate-limit.ts";
import { registerSecurityHeaders } from "./middleware/security-headers.ts";
import { registerCors } from "./middleware/cors.ts";
import { registerInputValidation } from "./middleware/input-validation.ts";
import { registerAuditHook } from "./middleware/audit-hook.ts";
import { registerTenantGuard } from "./middleware/tenant-guard.ts";
import { registerLicenseGate } from "./middleware/license-gate.ts";
import { registerAuditorWriteBlock } from "./middleware/auditor-write-block.ts";
import { registerSelfApprovalGuard } from "./middleware/self-approval-guard.ts";
import { registerVersionCheck } from "./middleware/version-check.ts";
import { registerEditLockManager } from "./middleware/edit-lock.ts";
import { registerElevationTokenValidator } from "./middleware/elevation-token-validator.ts";

import authRoutes from "./routes/auth/index.ts";
import deviceRoutes from "./routes/auth/devices.ts";
import syncRoutes from "./routes/sync/index.ts";
import ordersRoutes from "./routes/orders/index.ts";
import menuRoutes from "./routes/menu/index.ts";
import usersRoutes from "./routes/users/index.ts";
import outletsRoutes from "./routes/outlets/index.ts";
import brandsRoutes from "./routes/brands/index.ts";
import registersRoutes from "./routes/registers/index.ts";
import taxRoutes from "./routes/tax/index.ts";
import complianceRoutes from "./routes/compliance/index.ts";
import inventoryRoutes from "./routes/inventory/index.ts";
import deliveryRoutes from "./routes/delivery/index.ts";
import reportsRoutes from "./routes/reports/index.ts";
import themeRoutes from "./routes/theme/index.ts";
import notificationRoutes from "./routes/notifications/index.ts";
import dashboardRoutes from "./routes/dashboard/index.ts";
import shiftsRoutes from "./routes/shifts/index.ts";
import tenantsRoutes from "./routes/tenants/index.ts";
import loyaltyRoutes from "./routes/loyalty/index.ts";
import reviewsRoutes from "./routes/reviews/index.ts";
import superadminRoutes from "./routes/superadmin/index.ts";
import auditFlagsRoutes from "./routes/audit-flags/index.ts";
import cashRoutes from "./routes/cash/index.ts";
import eodRoutes from "./routes/eod/index.ts";
import elevationTokenRoutes from "./routes/elevation-tokens/index.ts";
import aggregatorRoutes from "./routes/aggregator/index.ts";
import expensesRoutes from "./routes/expenses/index.ts";
import floorRoutes from "./routes/floor/index.ts";
import recipesRoutes from "./routes/recipes/index.ts";
import promotionsRoutes from "./routes/promotions/index.ts";
import ridersRoutes from "./routes/riders/index.ts";
import { websocketPlugin } from "./websocket/index.ts";

import { getPool } from "@pos/db/client";
import { getRedis, closeRedis } from "./redis.ts";
import { logger } from "@pos/logger";

// ─── Pino logger options ───────────────────────────────────────────────────────

const isDev = process.env["NODE_ENV"] !== "production";

const pinoOptions = isDev
  ? {
      transport: {
        target: "pino-pretty",
        options: { colorize: true, translateTime: "SYS:standard" },
      },
      level: process.env["LOG_LEVEL"] ?? "debug",
    }
  : {
      level: process.env["LOG_LEVEL"] ?? "info",
    };

// ─── Server builder ───────────────────────────────────────────────────────────

export const buildServer = async () => {
  const server = Fastify({ logger: pinoOptions });

  // CORS handled by custom registerCors middleware below.
  await server.register(helmet);

  // SECURITY (audit B-004): refuse to boot without an explicit cookie
  // signing secret.
  const cookieSecret =
    process.env["COOKIE_SIGNING_SECRET"] ?? process.env["JWT_SECRET"];
  if (!cookieSecret || cookieSecret.length < 32) {
    throw new Error(
      "COOKIE_SIGNING_SECRET must be set to a value of at least 32 characters. " +
        "See docs/runbooks/secrets-and-cleanup.md for how to generate one.",
    );
  }
  await server.register(cookie, {
    secret: cookieSecret,
    hook: "onRequest",
  });
  // B-020: global @fastify/rate-limit backed by Redis.
  // The per-route logic (tiers, tenant aggregate) lives in
  // middleware/rate-limit.ts; this registration acts as the
  // global fallback / header-injection layer.
  const redis = getRedis();
  await server.register(rateLimit, {
    global: true,
    max: Number(process.env["RATE_LIMIT_READ_PER_MIN"] ?? 100),
    timeWindow: "1 minute",
    // Redis store — key format: rlflx:<route>:<ip>  (B-020)
    redis,
    nameSpace: "rlflx:",
    keyGenerator: (req) => {
      const ip = req.ip;
      const isAuth = req.url.startsWith("/api/v1/auth");
      const isSyncPush = req.url.startsWith("/api/v1/sync/push");
      const isWrite = ["POST", "PUT", "PATCH", "DELETE"].includes(req.method);
      if (isAuth) return `rlflx:auth:${ip}`;
      if (isSyncPush)
        return `rlflx:sync:${(req.headers["x-device-id"] as string | undefined) ?? ip}`;
      if (isWrite) return `rlflx:write:${ip}`;
      return `rlflx:read:${ip}`;
    },
    errorResponseBuilder: (_req, context) => ({
      error: "rate_limit_exceeded",
      message: `Too many requests. Retry after ${context.after}.`,
      retry_after: context.after,
    }),
    addHeadersOnExceeding: {
      "x-ratelimit-limit": true,
      "x-ratelimit-remaining": true,
      "x-ratelimit-reset": true,
    },
    addHeaders: {
      "x-ratelimit-limit": true,
      "x-ratelimit-remaining": true,
      "x-ratelimit-reset": true,
      "retry-after": true,
    },
  });

  // ─── Part 13 Security middleware ──────────────────────────────────────────
  await registerCors(server);
  await registerSecurityHeaders(server);
  await registerRateLimiting(server);
  await registerInputValidation(server);

  // ─── Part 16 WebSocket Server ─────────────────────────────────────────────
  await server.register(websocketPlugin);

  // ─── Global conventions & auth middleware ─────────────────────────────────
  registerConventions(server);
  registerAuthMiddleware(server);
  registerRoutePermissions(server);
  registerTenantGuard(server);
  registerLicenseGate(server);
  registerAuditorWriteBlock(server);
  registerSelfApprovalGuard(server);
  registerVersionCheck(server);
  registerElevationTokenValidator(server);
  registerEditLockManager(server);

  // ─── /ready — liveness probe (no dependency checks) ──────────────────────
  // Returns 200 as soon as the process is alive. Used by load balancer health
  // checks that run before dependencies (DB, Redis) are guaranteed reachable.
  server.get("/ready", async () => ({
    status: "ready",
    timestamp: new Date().toISOString(),
  }));

  // ─── /health — readiness probe (checks DB + Redis) ───────────────────────
  // B-023: A "healthy" response means the API can actually serve requests.
  // Kubernetes readiness probes should use /health; liveness probes use /ready.
  server.get("/health", async (_req, reply) => {
    const checks: Record<string, "ok" | "error"> = {};
    let allOk = true;

    // DB check
    try {
      const pool = getPool();
      await pool.query("SELECT 1");
      checks["db"] = "ok";
    } catch {
      checks["db"] = "error";
      allOk = false;
    }

    // Redis check
    try {
      const redis = getRedis();
      const pong = await redis.ping();
      checks["redis"] = pong === "PONG" ? "ok" : "error";
      if (checks["redis"] !== "ok") allOk = false;
    } catch {
      checks["redis"] = "error";
      allOk = false;
    }

    const statusCode = allOk ? 200 : 503;
    return reply.code(statusCode).send({
      status: allOk ? "ok" : "degraded",
      checks,
      timestamp: new Date().toISOString(),
    });
  });

  // ─── Auth (public) ────────────────────────────────────────────────────────
  await server.register(authRoutes, { prefix: "/api/v1/auth" });
  await server.register(deviceRoutes, { prefix: "/api/v1/devices" });

  // ─── Sync (Part 5 / 6.14) ────────────────────────────────────────────────
  await server.register(syncRoutes, { prefix: "/api/v1/sync" });

  // ─── Business domains (Part 6) ────────────────────────────────────────────
  await server.register(ordersRoutes, { prefix: "/api/v1/orders" });
  await server.register(auditFlagsRoutes, { prefix: "/api/v1/audit-flags" });
  await server.register(menuRoutes, { prefix: "/api/v1/menu" });
  await server.register(usersRoutes, { prefix: "/api/v1/users" });
  await server.register(outletsRoutes, { prefix: "/api/v1/outlets" });
  await server.register(brandsRoutes, { prefix: "/api/v1/brands" });
  await server.register(registersRoutes, { prefix: "/api/v1/registers" });
  await server.register(taxRoutes, { prefix: "/api/v1/tax" });
  await server.register(complianceRoutes, { prefix: "/api/v1/compliance" });
  await server.register(inventoryRoutes, { prefix: "/api/v1/inventory" });
  await server.register(deliveryRoutes, { prefix: "/api/v1/delivery" });
  await server.register(reportsRoutes, { prefix: "/api/v1/reports" });
  await server.register(themeRoutes, { prefix: "/api/v1/theme" });
  await server.register(notificationRoutes, {
    prefix: "/api/v1/notifications",
  });
  await server.register(dashboardRoutes, { prefix: "/api/v1/dashboard" });
  await server.register(shiftsRoutes, { prefix: "/api/v1/shifts" });
  await server.register(cashRoutes, { prefix: "/api/v1/cash" });
  await server.register(eodRoutes, { prefix: "/api/v1/eod" });
  await server.register(elevationTokenRoutes, { prefix: "/api/v1/elevation-tokens" });
  await server.register(aggregatorRoutes, { prefix: "/api/v1/aggregator" });
  await server.register(expensesRoutes, { prefix: "/api/v1/expenses" });
  await server.register(floorRoutes, { prefix: "/api/v1/floor" });
  await server.register(recipesRoutes, { prefix: "/api/v1/recipes" });
  await server.register(promotionsRoutes, { prefix: "/api/v1/promotions" });
  await server.register(ridersRoutes, { prefix: "/api/v1/riders" });
  await server.register(tenantsRoutes, { prefix: "/api/v1/tenants" });
  await server.register(loyaltyRoutes, { prefix: "/api/v1/loyalty" });
  await server.register(reviewsRoutes, { prefix: "/api/v1/reviews" });

  // ─── Superadmin routes ────────────────────────────────────────────────────
  await server.register(superadminRoutes, { prefix: "/api/superadmin/v1" });

  // ─── B-015: Auto-audit hook (fires after every successful mutation) ──────
  registerAuditHook(server);

  return server;
};

// ─── Entry point ──────────────────────────────────────────────────────────────

const start = async () => {
  const server = await buildServer();

  // ── B-023: Graceful SIGTERM shutdown ──────────────────────────────────────
  // Order: stop accepting new connections → drain in-flight → close DB → close Redis.
  process.on("SIGTERM", () => {
    logger.info("SIGTERM received — starting graceful shutdown");

    server.close(async () => {
      logger.info("Fastify server closed");

      // Close DB pool
      try {
        const pool = getPool();
        await pool.end();
        logger.info("pg pool closed");
      } catch (err) {
        logger.error({ err }, "Error closing pg pool");
      }

      // Close Redis
      try {
        await closeRedis();
      } catch (err) {
        logger.error({ err }, "Error closing Redis connection");
      }

      logger.info("Graceful shutdown complete");
      process.exit(0);
    });
  });

  try {
    // B-023: default port is now 4000 (was 3000)
    const port = process.env["PORT"] ? parseInt(process.env["PORT"], 10) : 4000;
    await server.listen({ port, host: "0.0.0.0" });
    logger.info({ port }, "Tenant API server started");
  } catch (err) {
    logger.error({ err }, "Tenant API failed to start");
    process.exit(1);
  }
};

if (require.main === module) {
  start();
}
