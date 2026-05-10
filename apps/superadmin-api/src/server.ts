/**
 * apps/superadmin-api/src/server.ts
 *
 * B-025 — Superadmin server
 *
 * Security layers:
 *   1. JWT context verification  — verifyAccessToken(token, 'superadmin')
 *                                   from @pos/auth rejects pos/dashboard tokens.
 *   2. IP allowlist              — SUPERADMIN_IP_ALLOWLIST env var
 *                                   (comma-separated IPs/CIDR); rejects with 403.
 *   3. TOTP enforcement          — request.authUser.totp_verified must be true,
 *                                   otherwise 401 + code TOTP_REQUIRED.
 *   4. Health + ready endpoints.
 *   5. Graceful SIGTERM shutdown.
 */
import Fastify, {
  type FastifyInstance,
  type FastifyRequest,
  type FastifyReply,
} from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";

import { verifyAccessToken } from "@pos/auth";
import { getPool, withSuperadmin } from "@pos/db/client";
import { logger } from "@pos/logger";

import clientRoutes from "./routes/clients/index.ts";
import authRoutes from "./routes/auth/index.ts";
import dashboardRoutes from "./routes/dashboard/index.ts";
import plansRoutes from "./routes/plans/index.ts";
import licenseRoutes from "./routes/licenses/index.ts";
import auditRoutes from "./routes/audit/index.ts";
import fleetRoutes from "./routes/fleet/index.ts";
import ticketsRoutes from "./routes/tickets/index.ts";
import versionsRoutes from "./routes/versions/index.ts";
import invoicesRoutes from "./routes/invoices/index.ts";
import adminRoutes from "./routes/admins/index.ts";
import notificationRoutes from "./routes/notifications/index.ts";

// ─── CIDR / IP matching ──────────────────────────────────────────────────────

/**
 * Parse SUPERADMIN_IP_ALLOWLIST env var into a set of allowed IPs/CIDRs.
 * Returns null when the env var is not set (= allowlist disabled, allow all).
 */
function parseAllowlist(): string[] | null {
  const raw = process.env["SUPERADMIN_IP_ALLOWLIST"];
  if (!raw || raw.trim() === "") return null;
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Very lightweight IP-in-CIDR check (IPv4 only).
 * Supports plain IPs (e.g. "1.2.3.4") and /prefix notation (e.g. "10.0.0.0/8").
 */
function ipInCidr(ip: string, cidr: string): boolean {
  if (!cidr.includes("/")) return ip === cidr;

  const [base, prefixStr] = cidr.split("/");
  const prefix = parseInt(prefixStr ?? "32", 10);

  const ipToInt = (addr: string): number => {
    const parts = addr.split(".").map(Number);
    if (parts.length !== 4 || parts.some((p) => isNaN(p))) return -1;
    return (
      ((parts[0]! << 24) | (parts[1]! << 16) | (parts[2]! << 8) | parts[3]!) >>>
      0
    );
  };

  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return (ipToInt(ip) & mask) === (ipToInt(base ?? "") & mask);
}

function isIpAllowed(ip: string, allowlist: string[]): boolean {
  return allowlist.some((entry) => ipInCidr(ip, entry));
}

// ─── Auth decoration ─────────────────────────────────────────────────────────

declare module "fastify" {
  interface FastifyRequest {
    authUser: {
      id: string;
      email: string;
      full_name: string;
      role: string;
      totp_verified: boolean;
    };
  }
}

// ─── Server builder ──────────────────────────────────────────────────────────

export const buildServer = async (): Promise<FastifyInstance> => {
  const server = Fastify({
    logger:
      process.env["NODE_ENV"] !== "production"
        ? {
            transport: {
              target: "pino-pretty",
              options: { colorize: true, translateTime: "SYS:standard" },
            },
            level: process.env["LOG_LEVEL"] ?? "debug",
          }
        : { level: process.env["LOG_LEVEL"] ?? "info" },
  });

  await server.register(cors, {
    origin:
      (process.env["SUPERADMIN_CORS_ORIGIN"] ?? "").split(",").filter(Boolean)
        .length > 0
        ? (process.env["SUPERADMIN_CORS_ORIGIN"] ?? "")
            .split(",")
            .map((s) => s.trim())
        : true,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  });

  await server.register(helmet, {
    contentSecurityPolicy: false, // API — no HTML
  });

  // Conservative rate limit on the superadmin API
  await server.register(rateLimit, {
    global: true,
    max: Number(process.env["SUPERADMIN_RATE_LIMIT"] ?? 60),
    timeWindow: "1 minute",
    keyGenerator: (req) => req.ip,
    errorResponseBuilder: (_req, ctx) => ({
      error: "rate_limit_exceeded",
      message: `Too many requests. Retry after ${ctx.after}.`,
      retry_after: ctx.after,
    }),
  });

  // ─── Security: IP Allowlist ────────────────────────────────────────────────
  const allowlist = parseAllowlist();

  server.addHook(
    "onRequest",
    async (request: FastifyRequest, reply: FastifyReply) => {
      if (!allowlist) return; // not configured — allow all
      const clientIp = request.ip;
      if (!isIpAllowed(clientIp, allowlist)) {
        request.log.warn(
          { ip: clientIp },
          "Superadmin access denied: IP not in allowlist",
        );
        return reply.code(403).send({
          error: "forbidden",
          message: "Access denied: your IP address is not allowed.",
        });
      }
    },
  );

  // ─── /ready — liveness probe ───────────────────────────────────────────────
  server.get("/ready", async () => ({
    status: "ready",
    timestamp: new Date().toISOString(),
  }));

  // ─── /health — readiness probe ────────────────────────────────────────────
  server.get("/health", async (_req, reply) => {
    const checks: Record<string, "ok" | "error"> = {};
    let allOk = true;

    try {
      const pool = getPool();
      await pool.query("SELECT 1");
      checks["db"] = "ok";
    } catch {
      checks["db"] = "error";
      allOk = false;
    }

    return reply.code(allOk ? 200 : 503).send({
      status: allOk ? "ok" : "degraded",
      checks,
      timestamp: new Date().toISOString(),
    });
  });

  // ─── Auth routes (public — no JWT required) ───────────────────────────────
  await server.register(authRoutes, { prefix: "/api/superadmin/v1/auth" });

  // ─── JWT + TOTP middleware for all routes below ───────────────────────────
  //
  // B-025-1: verifyAccessToken checks the token was issued for the
  //          'superadmin' context, rejecting POS/dashboard tokens.
  // B-025-3: TOTP must be verified (totp_verified claim = true).
  //
  server.addHook(
    "onRequest",
    async (request: FastifyRequest, reply: FastifyReply) => {
      // Skip public routes
      const publicPaths = ["/ready", "/health", "/api/superadmin/v1/auth/"];
      const isPublic = publicPaths.some((p) => request.url.startsWith(p));
      if (isPublic) return;

      // Extract Bearer token
      const authHeader = request.headers["authorization"];
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return reply.code(401).send({
          error: "unauthorized",
          message: "Missing or malformed Authorization header.",
        });
      }

      const token = authHeader.slice(7);
      let verified;
      try {
        // B-025-1: context = 'superadmin' — rejects pos/dashboard tokens
        verified = verifyAccessToken(token, "superadmin");
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        request.log.warn({ err: msg }, "Superadmin JWT verification failed");
        return reply.code(401).send({ error: "unauthorized", message: msg });
      }

      // B-025-3: TOTP enforcement
      if (verified["totp_verified"] !== true) {
        return reply.code(401).send({
          error: "TOTP_REQUIRED",
          message:
            "TOTP verification is required for superadmin access. Please complete MFA.",
        });
      }

      // Attach auth context for downstream route handlers
      request.authUser = {
        id: verified["sub"] as string,
        email: (verified["email"] as string) ?? "",
        full_name: (verified["full_name"] as string) ?? "",
        role: (verified["role"] as string) ?? "superadmin",
        totp_verified: true,
      };
    },
  );

  // ─── Protected routes ────────────────────────────────────────────────────
  await server.register(clientRoutes, { prefix: "/api/superadmin/v1/clients" });
  await server.register(dashboardRoutes, {
    prefix: "/api/superadmin/v1/dashboard",
  });
  await server.register(plansRoutes, { prefix: "/api/superadmin/v1/plans" });
  await server.register(licenseRoutes, {
    prefix: "/api/superadmin/v1/licenses",
  });
  await server.register(auditRoutes, {
    prefix: "/api/superadmin/v1/audit-logs",
  });
  await server.register(fleetRoutes, { prefix: "/api/superadmin/v1/fleet" });
  await server.register(ticketsRoutes, {
    prefix: "/api/superadmin/v1/tickets",
  });
  await server.register(versionsRoutes, {
    prefix: "/api/superadmin/v1/versions",
  });
  await server.register(invoicesRoutes, {
    prefix: "/api/superadmin/v1/invoices",
  });
  await server.register(adminRoutes, { prefix: "/api/superadmin/v1/admins" });
  await server.register(notificationRoutes, {
    prefix: "/api/superadmin/v1/notifications",
  });

  return server;
};

// ─── Entry point ─────────────────────────────────────────────────────────────

const start = async (): Promise<void> => {
  const server = await buildServer();

  // B-025-5: Graceful SIGTERM shutdown
  process.on("SIGTERM", () => {
    logger.info(
      "SIGTERM received — starting graceful shutdown (superadmin-api)",
    );

    server.close(async () => {
      logger.info("Fastify superadmin server closed");

      try {
        const pool = getPool();
        await pool.end();
        logger.info("pg pool closed (superadmin-api)");
      } catch (err) {
        logger.error({ err }, "Error closing pg pool (superadmin-api)");
      }

      logger.info("Superadmin API graceful shutdown complete");
      process.exit(0);
    });
  });

  try {
    const port = process.env["SUPERADMIN_PORT"]
      ? parseInt(process.env["SUPERADMIN_PORT"], 10)
      : 4001;
    await server.listen({ port, host: "0.0.0.0" });
    logger.info({ port }, "Superadmin API server started");
  } catch (err) {
    logger.error({ err }, "Superadmin API failed to start");
    process.exit(1);
  }
};

if (require.main === module) {
  start();
}
