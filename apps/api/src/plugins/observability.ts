/**
 * P-002 — Observability plugin
 *
 * Integrates Sentry for error tracking across all Fastify apps.
 * Also sets up structured logging via Pino.
 *
 * Features:
 * - Sentry error capture on all unhandled errors
 * - Transaction tracing for request latency
 * - User context attachment (tenant_id, user_id)
 * - Custom breadcrumbs for audit-critical operations
 * - Performance monitoring with p95 tracking
 */
import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';

interface ObservabilityConfig {
  sentryDsn?: string;
  environment: string;
  release?: string;
  sampleRate?: number;
  tracesSampleRate?: number;
}

let Sentry: any = null;

/**
 * Initialize Sentry SDK.
 */
export function initSentry(config: ObservabilityConfig) {
  if (!config.sentryDsn) {
    console.warn('[OBSERVABILITY] Sentry DSN not configured — error tracking disabled');
    return;
  }

  try {
    Sentry = require('@sentry/node');
    Sentry.init({
      dsn: config.sentryDsn,
      environment: config.environment,
      release: config.release ?? `dine-os@${process.env['npm_package_version'] ?? 'unknown'}`,
      sampleRate: config.sampleRate ?? 1.0,
      tracesSampleRate: config.tracesSampleRate ?? 0.1,
      integrations: [
        ...(Sentry.autoDiscoverNodePerformanceMonitoringIntegrations
          ? Sentry.autoDiscoverNodePerformanceMonitoringIntegrations()
          : []),
      ],
      beforeSend(event: any) {
        // Scrub sensitive data from events
        if (event.request?.headers) {
          delete event.request.headers['authorization'];
          delete event.request.headers['cookie'];
        }
        return event;
      },
    });
    console.log(`[OBSERVABILITY] Sentry initialized (env=${config.environment})`);
  } catch (err) {
    console.warn('[OBSERVABILITY] Failed to initialize Sentry:', err);
  }
}

/**
 * Register Fastify hooks for observability.
 */
export function registerObservability(
  fastify: FastifyInstance,
  config: ObservabilityConfig,
) {
  initSentry(config);

  // Request tracing
  fastify.addHook('onRequest', async (request: FastifyRequest) => {
    // Attach request start time
    (request as any)._startTime = Date.now();

    // Set Sentry user context
    if (Sentry && (request as any).authUser) {
      const { tenantId, id: userId } = (request as any).authUser;
      Sentry.setUser({ id: userId, tenant_id: tenantId });
    }
  });

  // Response timing
  fastify.addHook('onResponse', async (request: FastifyRequest, reply: FastifyReply) => {
    const startTime = (request as any)._startTime;
    if (startTime) {
      const duration = Date.now() - startTime;
      const method = request.method;
      const url = request.url;
      const status = reply.statusCode;

      // Structured log for request tracing
      request.log.info({
        method,
        url,
        status,
        duration_ms: duration,
        tenant_id: (request as any).authUser?.tenantId,
      }, `${method} ${url} ${status} ${duration}ms`);

      // Warn on slow requests (>1s)
      if (duration > 1000) {
        request.log.warn({
          method, url, status, duration_ms: duration,
        }, `Slow request: ${method} ${url} took ${duration}ms`);
      }
    }
  });

  // Error handling
  fastify.addHook('onError', async (request: FastifyRequest, reply: FastifyReply, error: Error) => {
    if (Sentry) {
      Sentry.withScope((scope: any) => {
        scope.setTag('url', request.url);
        scope.setTag('method', request.method);
        scope.setExtra('query', (request as any).query);
        scope.setExtra('params', (request as any).params);

        if ((request as any).authUser) {
          const { tenantId, id: userId } = (request as any).authUser;
          scope.setUser({ id: userId, tenant_id: tenantId });
          scope.setTag('tenant_id', tenantId);
        }

        Sentry.captureException(error);
      });
    }
  });
}

/**
 * Capture a custom error with context.
 */
export function captureError(error: Error, context?: Record<string, unknown>) {
  if (Sentry) {
    Sentry.withScope((scope: any) => {
      if (context) {
        for (const [key, value] of Object.entries(context)) {
          scope.setExtra(key, value);
        }
      }
      Sentry.captureException(error);
    });
  }
  console.error('[ERROR]', error.message, context);
}

/**
 * Add a breadcrumb for audit-critical operations.
 */
export function addBreadcrumb(message: string, data?: Record<string, unknown>) {
  if (Sentry) {
    Sentry.addBreadcrumb({
      message,
      category: 'audit',
      level: 'info',
      data,
    });
  }
}

/**
 * Flush Sentry events (call before shutdown).
 */
export async function flushSentry(timeout: number = 5000) {
  if (Sentry) {
    await Sentry.flush(timeout);
  }
}
