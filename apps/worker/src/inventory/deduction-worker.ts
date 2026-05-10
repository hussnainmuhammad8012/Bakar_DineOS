/**
 * apps/worker/src/inventory/deduction-worker.ts
 *
 * BullMQ worker for asynchronous inventory deduction (Part 11.1).
 *
 * Listens to the 'inventory-deduction' queue. 
 * When an order is paid, this worker resolves the recipes for all items
 * in the order and deducts raw ingredients from inventory.
 */
import { Worker, Queue, type Job } from 'bullmq';
import pg from 'pg';
import { executeDeduction, type OrderItem } from '@pos/recipe-engine';

const connection = {
  host: process.env['REDIS_HOST'] || 'localhost',
  port: Number(process.env['REDIS_PORT'] || 6379),
};

const pool = new pg.Pool({ connectionString: process.env['DATABASE_URL'], max: 10 });

export const inventoryQueue = new Queue('inventory-deduction', { connection });

interface DeductionJobData {
  tenant_id: string;
  outlet_id: string;
  order_id: string;
}

export function startInventoryWorker() {
  const worker = new Worker<DeductionJobData>(
    'inventory-deduction',
    async (job: Job<DeductionJobData>) => {
      const { tenant_id, outlet_id, order_id } = job.data;

      // 1. Get order items with their modifiers
      // Note: In a real system you might want to fetch this more efficiently
      const { rows: orderItemsRows } = await pool.query(`
        SELECT 
          oi.id, 
          oi.menu_item_id, 
          oi.variant_id, 
          oi.qty,
          (
            SELECT json_agg(json_build_object('modifier_id', oim.modifier_id, 'qty', oim.qty))
            FROM order_item_modifiers oim
            WHERE oim.order_item_id = oi.id
          ) as modifiers
        FROM order_items oi
        WHERE oi.order_id = $1 AND oi.tenant_id = $2
      `, [order_id, tenant_id]);

      if (orderItemsRows.length === 0) {
        return; // Nothing to deduct
      }

      const orderItems: OrderItem[] = orderItemsRows.map(row => ({
        id: row.id,
        menu_item_id: row.menu_item_id,
        variant_id: row.variant_id,
        qty: Number(row.qty),
        modifiers: row.modifiers || []
      }));

      // 2. Execute deduction within a transaction to guarantee atomicity
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        
        // Execute the deduction pipeline
        await executeDeduction(client, tenant_id, outlet_id, order_id, orderItems, new Date());
        
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error; // Let BullMQ retry
      } finally {
        client.release();
      }
    },
    {
      connection,
      concurrency: 5, // Deductions can happen concurrently, though row locks on `ingredient_batches` will serialize conflicting items
    }
  );

  worker.on('failed', (job, err) => {
    console.error(`[Inventory Worker] job ${job?.id} failed:`, err.message);
  });

  return worker;
}

/**
 * Helper to enqueue an order for deduction.
 * Called from the Payment API once an order is marked as paid.
 */
export async function enqueueInventoryDeduction(data: DeductionJobData) {
  await inventoryQueue.add('deduct', data, {
    attempts: 5,
    backoff: { type: 'exponential', delay: 2000 },
    removeOnComplete: true,
  });
}
