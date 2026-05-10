import pino from 'pino';

import { buildRedactPaths } from './redact.ts';

export type LogContext = {
  tenant_id?: string;
  user_id?: string;
  device_id?: string;
  outlet_id?: string;
  request_id?: string;
  module?: string;
};

const isDev = process.env['NODE_ENV'] !== 'production';

// Root logger — always use child loggers with context in handlers.
const rootLogger = pino({
  level: process.env['LOG_LEVEL'] ?? (isDev ? 'debug' : 'info'),
  redact: {
    paths: buildRedactPaths(),
    censor: '[REDACTED]',
  },
  ...(isDev
    ? {
        transport: {
          target: 'pino-pretty',
          options: { colorize: true, translateTime: 'SYS:standard' },
        },
      }
    : {}),
  base: {
    service: process.env['SERVICE_NAME'] ?? 'pos-api',
    env: process.env['NODE_ENV'] ?? 'development',
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});

/**
 * Create a child logger with tenant/request context.
 * Every Fastify handler should call this at the start of the request.
 */
export function createLogger(ctx: LogContext): pino.Logger {
  return rootLogger.child(ctx);
}

/**
 * The root logger for use in startup code and workers.
 * Prefer createLogger() in request handlers.
 */
export { rootLogger as logger };

export type Logger = pino.Logger;
