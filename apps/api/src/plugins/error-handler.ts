/**
 * B-024 — Error envelope sanitization
 *
 * Ensures no internal details (stack traces, SQL errors, file paths)
 * leak to the client. All errors are mapped to a standardized envelope:
 *
 * {
 *   error: {
 *     code: string,       // Machine-readable error code
 *     message: string,    // User-friendly message
 *     request_id?: string // For support correlation
 *   }
 * }
 */
import type { FastifyInstance, FastifyError, FastifyRequest, FastifyReply } from 'fastify';
import { randomUUID } from 'crypto';

interface SanitizedError {
  error: {
    code: string;
    message: string;
    request_id: string;
  };
}

/**
 * Map of known error codes to user-friendly messages.
 */
const ERROR_MESSAGES: Record<string, string> = {
  FST_ERR_VALIDATION: 'Invalid request data. Please check your input.',
  FST_ERR_NOT_FOUND: 'The requested resource was not found.',
  UNAUTHORIZED: 'Authentication required. Please log in.',
  FORBIDDEN: 'You do not have permission to perform this action.',
  CONFLICT: 'A conflict occurred. Please try again.',
  RATE_LIMIT: 'Too many requests. Please slow down.',
  NOT_FOUND: 'Resource not found.',
  TOKEN_INVALID: 'Your session has expired. Please log in again.',
  TOKEN_REVOKED: 'Your session has been revoked. Please log in again.',
  TOKEN_CTX_MISMATCH: 'Invalid authentication context.',
};

/**
 * Patterns that indicate internal details that must NOT be exposed.
 */
const INTERNAL_PATTERNS = [
  /at\s+\S+\s+\(/,           // Stack trace lines
  /node_modules/,             // Internal paths
  /\.ts:\d+:\d+/,             // TypeScript file references
  /\.js:\d+:\d+/,             // JavaScript file references
  /ECONNREFUSED/,             // Connection details
  /ENOTFOUND/,                // DNS details
  /password|secret|key/i,     // Credential leaks
  /SELECT|INSERT|UPDATE|DELETE/i, // SQL leaks
  /relation ".*" does not exist/, // Schema leaks
  /column ".*" does not exist/,   // Schema leaks
  /duplicate key value/,          // Constraint details
];

/**
 * Check if an error message contains internal details.
 */
function containsInternalDetails(message: string): boolean {
  return INTERNAL_PATTERNS.some(pattern => pattern.test(message));
}

/**
 * Sanitize an error for client response.
 */
function sanitizeError(
  error: FastifyError | Error,
  requestId: string,
  statusCode: number,
): SanitizedError {
  const code = (error as FastifyError).code ?? 'INTERNAL_ERROR';
  let message = error.message;

  // Never expose internal details
  if (containsInternalDetails(message)) {
    message = statusCode >= 500
      ? 'An internal error occurred. Please contact support with your request ID.'
      : 'Request could not be processed.';
  }

  // Use known friendly messages when available
  if (ERROR_MESSAGES[code]) {
    message = ERROR_MESSAGES[code]!;
  }

  // Truncate overly long messages
  if (message.length > 200) {
    message = message.slice(0, 200) + '...';
  }

  return {
    error: {
      code,
      message,
      request_id: requestId,
    },
  };
}

/**
 * Register the error handler on Fastify.
 */
export function registerErrorHandler(fastify: FastifyInstance) {
  fastify.setErrorHandler((error: FastifyError, request: FastifyRequest, reply: FastifyReply) => {
    const requestId = (request.headers['x-request-id'] as string) ?? randomUUID();
    const statusCode = error.statusCode ?? 500;

    // Log the full error internally
    if (statusCode >= 500) {
      request.log.error({
        request_id: requestId,
        error: error.message,
        stack: error.stack,
        url: request.url,
        method: request.method,
      }, 'Internal server error');
    } else {
      request.log.warn({
        request_id: requestId,
        error: error.message,
        code: error.code,
        url: request.url,
      }, `Client error ${statusCode}`);
    }

    const sanitized = sanitizeError(error, requestId, statusCode);
    reply.code(statusCode).send(sanitized);
  });
}
