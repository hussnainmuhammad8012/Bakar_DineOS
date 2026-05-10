/**
 * apps/api/src/queues.ts
 *
 * Exposes BullMQ queues for the API to push jobs into.
 * The actual workers run in apps/worker.
 */
import { Queue } from 'bullmq';

const connection = {
  host: process.env['REDIS_HOST'] || 'localhost',
  port: Number(process.env['REDIS_PORT'] || 6379),
};

export const inventoryQueue = new Queue('inventory-deduction', { connection });
export const fbrQueue = new Queue('fbr-submission', { connection });
