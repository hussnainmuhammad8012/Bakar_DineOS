/**
 * apps/api/src/middleware/cors.ts
 *
 * Part 13.2 — CORS Configuration (B-021 hardened)
 *
 * Strict allowlist enforced in ALL environments — including non-production.
 * The old code used `if (non-prod || origin in allowlist)` which allowed any
 * origin in non-prod; that made it trivially easy to bypass CORS locally.
 *
 * Allowed origins:
 *   Production (hardcoded):
 *     - https://app.posplatform.pk        (tenant dashboard SPA)
 *     - https://admin.posplatform.pk      (superadmin SPA)
 *
 *   Development (hardcoded localhost ports for common dev servers):
 *     - http://localhost:3000
 *     - http://localhost:3001
 *     - http://localhost:5173  (Vite)
 *     - http://localhost:8081
 *     - http://127.0.0.1:8081
 *
 *   Additional origins (env-driven, comma-separated):
 *     CORS_ADDITIONAL_ORIGINS=http://localhost:4321,http://localhost:9000
 *
 * Notes:
 *   - Wildcard *.posplatform.pk is NOT used (too broad).
 *   - POS desktop / mobile do not need CORS (no browser origin header).
 *   - Webhooks are CSRF-immune (HMAC signature verified).
 */
import type { FastifyInstance } from "fastify";

// ─── Allowlist construction ────────────────────────────────────────────────────

const ALLOWED_ORIGINS = new Set<string>([
  // Production origins — always present
  "https://app.posplatform.pk",
  "https://admin.posplatform.pk",

  // Localhost origins for development
  "http://localhost:3000",
  "http://localhost:3001",
  "http://localhost:5173",
  "http://localhost:8081",
  "http://127.0.0.1:8081",
]);

// CORS_ADDITIONAL_ORIGINS lets teams add extra dev ports without code changes.
// Example: CORS_ADDITIONAL_ORIGINS=http://localhost:4321,http://localhost:9000
const additionalOrigins = process.env["CORS_ADDITIONAL_ORIGINS"];
if (additionalOrigins) {
  for (const origin of additionalOrigins.split(",")) {
    const trimmed = origin.trim();
    if (trimmed) ALLOWED_ORIGINS.add(trimmed);
  }
}

// ─── Plugin ───────────────────────────────────────────────────────────────────

export async function registerCors(server: FastifyInstance): Promise<void> {
  server.addHook("onRequest", async (req, reply) => {
    const origin = req.headers.origin;

    if (origin) {
      // B-021: always check the allowlist, regardless of NODE_ENV.
      // Non-prod should behave identically to prod so misconfigurations
      // are caught before deployment.
      if (ALLOWED_ORIGINS.has(origin)) {
        reply.header("Access-Control-Allow-Origin", origin);
        reply.header("Access-Control-Allow-Credentials", "true");
        reply.header(
          "Access-Control-Allow-Methods",
          "GET,POST,PUT,PATCH,DELETE,OPTIONS",
        );
        reply.header(
          "Access-Control-Allow-Headers",
          "Content-Type,Authorization,X-Device-Id,X-Device-Sig,X-Request-Id,X-Idempotency-Key",
        );
        reply.header("Access-Control-Max-Age", "86400");
      }
      // Origins NOT in the allowlist receive no CORS headers — the browser
      // will block the response, which is the intended behaviour.
    }

    // Handle preflight — always respond 204 (with or without headers above).
    if (req.method === "OPTIONS") {
      return reply.code(204).send();
    }
  });
}
