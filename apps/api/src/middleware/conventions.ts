/**
 * API Conventions Middleware (Part 6.0 + B-024)
 *
 * - Attaches X-Request-Id to every response
 * - Enforces Cache-Control: private, no-store on all responses
 * - Standard error envelope
 * - B-024: 5xx errors never echo internal messages to the client.
 *          Full error is logged via Pino. 4xx messages are kept (safe/informative).
 */
import type { FastifyInstance } from "fastify";
import { randomUUID } from "crypto";
import { logger } from "@pos/logger";

export function registerConventions(fastify: FastifyInstance) {
  // Attach X-Request-Id to every request/response
  fastify.addHook("onRequest", async (request, reply) => {
    const requestId =
      (request.headers["x-request-id"] as string) ?? randomUUID();
    (request as any).requestId = requestId;
    reply.header("X-Request-Id", requestId);
    reply.header("Cache-Control", "private, no-store");
  });

  // Standard error envelope — B-024 hardened
  fastify.setErrorHandler((error, request, reply) => {
    const requestId = (request as any).requestId ?? "";
    const statusCode = error.statusCode ?? 500;

    if (statusCode >= 500) {
      // ── B-024: Never leak internal error details in 5xx responses ──────
      // Log the full error (stack trace, message, code) server-side for
      // observability, but return only a generic message to the caller.
      logger.error(
        {
          err: error,
          request_id: requestId,
          method: request.method,
          url: request.url,
          status_code: statusCode,
        },
        "Internal server error",
      );

      reply.status(statusCode).send({
        error: {
          code: (error as any).code ?? "INTERNAL_ERROR",
          message: "Internal error",
          request_id: requestId,
        },
      });
    } else {
      // ── 4xx: keep the message — it is informative and safe ─────────────
      reply.status(statusCode).send({
        error: {
          code: (error as any).code ?? "CLIENT_ERROR",
          message: error.message,
          request_id: requestId,
          details: (error as any).details ?? undefined,
        },
      });
    }
  });
}

/** Throw a standardised 403 with a permission code */
export function permissionDenied(permission: string): never {
  const err = new Error(`Permission denied: ${permission}`) as any;
  err.statusCode = 403;
  err.code = "PERMISSION_DENIED";
  err.details = { required_permission: permission };
  throw err;
}

/** Throw a standardised 404 */
export function notFound(resource: string, id?: string): never {
  const err = new Error(`${resource}${id ? ` '${id}'` : ""} not found`) as any;
  err.statusCode = 404;
  err.code = "NOT_FOUND";
  throw err;
}
