/**
 * W-001 — Worker queues setup
 *
 * All 12 queues from plan §1.5 with documented concurrency,
 * retry strategy, and dead-letter queue configuration.
 *
 * Uses BullMQ backed by Redis. Each queue has:
 *   - Defined concurrency
 *   - Retry with exponential backoff
 *   - Dead-letter queue after max attempts
 *   - Scheduled/cron jobs where applicable
 */
import { Queue, Worker } from 'bullmq';
import type { ConnectionOptions, WorkerOptions, JobsOptions } from 'bullmq';

// ─── Queue Definitions ───────────────────────────────────────────────────────

export interface QueueConfig {
  name: string;
  concurrency: number;
  maxRetries: number;
  backoffType: 'exponential' | 'fixed';
  backoffDelay: number; // ms
  cron?: string; // Optional cron schedule
  description: string;
}

export const QUEUE_CONFIGS: QueueConfig[] = [
  {
    name: 'fbr-submission',
    concurrency: 5,
    maxRetries: 10,
    backoffType: 'exponential',
    backoffDelay: 5000,
    description: 'FBR fiscal invoice submission (B-019). Retries with exponential backoff for network flakiness.',
  },
  {
    name: 'fbr-cancel',
    concurrency: 2,
    maxRetries: 5,
    backoffType: 'exponential',
    backoffDelay: 10000,
    description: 'FBR invoice cancellation for voided orders (B-013).',
  },
  {
    name: 'receipt-reprint',
    concurrency: 3,
    maxRetries: 3,
    backoffType: 'fixed',
    backoffDelay: 2000,
    description: 'Async receipt re-print after FBR success (B-031).',
  },
  {
    name: 'audit-partition-extender',
    concurrency: 1,
    maxRetries: 3,
    backoffType: 'fixed',
    backoffDelay: 60000,
    cron: '0 21 * * *', // 02:00 PKT = 21:00 UTC
    description: 'Daily audit_logs partition extender (B-016). Creates next 6 months of partitions.',
  },
  {
    name: 'audit-hash-chain',
    concurrency: 1,
    maxRetries: 3,
    backoffType: 'fixed',
    backoffDelay: 30000,
    cron: '0 * * * *', // Every hour
    description: 'Hourly audit log hash chain computation for tamper detection (B-033).',
  },
  {
    name: 'critical-alerts',
    concurrency: 10,
    maxRetries: 5,
    backoffType: 'exponential',
    backoffDelay: 1000,
    description: 'Critical alert push notifications to owner mobile (M-003).',
  },
  {
    name: 'branch-offline-detect',
    concurrency: 1,
    maxRetries: 2,
    backoffType: 'fixed',
    backoffDelay: 10000,
    cron: '*/5 * * * *', // Every 5 minutes
    description: 'Check heartbeats and flag branches offline >5min (B-018).',
  },
  {
    name: 'data-export',
    concurrency: 2,
    maxRetries: 3,
    backoffType: 'exponential',
    backoffDelay: 10000,
    description: 'Tenant data export to encrypted ZIP (P-005).',
  },
  {
    name: 'tenant-cleanup',
    concurrency: 1,
    maxRetries: 2,
    backoffType: 'fixed',
    backoffDelay: 60000,
    description: 'Tenant deletion/archival after 30-day grace period (P-006).',
  },
  {
    name: 'notification-fanout',
    concurrency: 10,
    maxRetries: 5,
    backoffType: 'exponential',
    backoffDelay: 2000,
    description: 'Fan out notifications to configured channels (in-app, email, push, WhatsApp, SMS).',
  },
  {
    name: 'report-generation',
    concurrency: 3,
    maxRetries: 2,
    backoffType: 'fixed',
    backoffDelay: 5000,
    description: 'Server-side report PDF/CSV generation via Puppeteer (D-006).',
  },
  {
    name: 'wastage-pattern-detector',
    concurrency: 1,
    maxRetries: 2,
    backoffType: 'fixed',
    backoffDelay: 10000,
    cron: '0 */6 * * *', // every 6 hours
    description: 'Detect repeated wastage patterns and branch cost spikes.',
  },
  {
    name: 'pos-update-check',
    concurrency: 1,
    maxRetries: 2,
    backoffType: 'fixed',
    backoffDelay: 30000,
    cron: '0 */4 * * *', // Every 4 hours
    description: 'Check for POS desktop updates and notify devices (POS-013).',
  },
];

// ─── Queue Registry ──────────────────────────────────────────────────────────

const queues = new Map<string, Queue>();
const workers = new Map<string, Worker>();

/**
 * Initialize all queues with their configurations.
 * Returns the queue map for handler registration.
 */
export function initializeQueues(connection: ConnectionOptions): Map<string, Queue> {
  for (const config of QUEUE_CONFIGS) {
    const queue = new Queue(config.name, {
      connection,
      defaultJobOptions: {
        attempts: config.maxRetries,
        backoff: {
          type: config.backoffType,
          delay: config.backoffDelay,
        },
        removeOnComplete: { count: 1000, age: 7 * 24 * 3600 }, // Keep 1000 or 7 days
        removeOnFail: { count: 5000, age: 30 * 24 * 3600 },     // Keep 5000 or 30 days (DLQ)
      },
    });

    queues.set(config.name, queue);

    // Schedule cron jobs if configured
    if (config.cron) {
      queue.add(
        `${config.name}-scheduled`,
        {},
        {
          repeat: { pattern: config.cron },
          jobId: `${config.name}-cron`,
        },
      ).catch((err: Error) => {
        console.error(`[WORKER] Failed to schedule cron for ${config.name}:`, err.message);
      });
    }
  }

  return queues;
}

/**
 * Register a worker handler for a specific queue.
 */
export function registerWorker(
  queueName: string,
  processor: (job: any) => Promise<any>,
  connection: ConnectionOptions,
): Worker {
  const config = QUEUE_CONFIGS.find(q => q.name === queueName);
  if (!config) throw new Error(`Unknown queue: ${queueName}`);

  const workerOptions: WorkerOptions = {
    connection,
    concurrency: config.concurrency,
  };

  const worker = new Worker(queueName, processor, workerOptions);

  worker.on('completed', (job) => {
    console.log(`[WORKER:${queueName}] Job ${job.id} completed`);
  });

  worker.on('failed', (job, err) => {
    console.error(`[WORKER:${queueName}] Job ${job?.id} failed:`, err.message);
    if (job && job.attemptsMade >= config.maxRetries) {
      console.error(`[WORKER:${queueName}] Job ${job.id} moved to DLQ after ${config.maxRetries} attempts`);
    }
  });

  workers.set(queueName, worker);
  return worker;
}

/**
 * Get a queue by name for enqueuing jobs.
 */
export function getQueue(name: string): Queue | undefined {
  return queues.get(name);
}

/**
 * Gracefully shut down all workers and close all queues.
 */
export async function shutdownWorkers(): Promise<void> {
  console.log('[WORKER] Shutting down all workers...');

  const workerClosePromises = Array.from(workers.values()).map(w =>
    w.close().catch(err => console.error('[WORKER] Error closing worker:', err)),
  );
  await Promise.all(workerClosePromises);

  const queueClosePromises = Array.from(queues.values()).map(q =>
    q.close().catch(err => console.error('[WORKER] Error closing queue:', err)),
  );
  await Promise.all(queueClosePromises);

  console.log('[WORKER] All workers shut down.');
}

/**
 * Get the registry of all queue configs (for Bull Board or API inspection).
 */
export function getQueueRegistry(): QueueConfig[] {
  return QUEUE_CONFIGS;
}

/**
 * Get all Queue instances (for Bull Board mount).
 */
export function getAllQueues(): Queue[] {
  return Array.from(queues.values());
}
