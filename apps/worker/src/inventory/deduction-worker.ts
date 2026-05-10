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

interface NegativeStockEventJobData {
  tenant_id: string;
  outlet_id: string;
  order_id: string;
  inventory_item_id: string;
  current_stock: number;
}

export function startInventoryWorker() {
  const worker = new Worker<DeductionJobData | NegativeStockEventJobData>(
    'inventory-deduction',
    async (job: Job<DeductionJobData | NegativeStockEventJobData>) => {
      if (job.name === "negative_stock_event") {
        const data = job.data as NegativeStockEventJobData;
        await handleNegativeStockEvent(data);
        return;
      }

      const { tenant_id, outlet_id, order_id } = job.data as DeductionJobData;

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
        
        // Execute the deduction pipeline and emit negative-stock events.
        await executeDeduction(
          client,
          tenant_id,
          outlet_id,
          order_id,
          orderItems,
          new Date(),
          async (event) => {
            await inventoryQueue.add("negative_stock_event", event, {
              attempts: 3,
              backoff: { type: "exponential", delay: 1500 },
              removeOnComplete: true,
            });
          },
        );
        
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
      concurrency: 1, // Phase 7: serial processing guarantees HLC-ascending order within each outlet for WAC determinism
    }
  );

  worker.on('failed', (job, err) => {
    console.error(`[Inventory Worker] job ${job?.id} failed:`, err.message);
  });

  return worker;
}

async function handleNegativeStockEvent(data: NegativeStockEventJobData): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    await client.query(
      `
      INSERT INTO audit_logs (
        tenant_id, actor_type, actor_id, outlet_id, module, action,
        resource_type, resource_id, after_state, metadata
      ) VALUES ($1, 'system', NULL, $2, 'inventory', 'negative_stock_event', 'inventory_item', $3, $4, $5)
      `,
      [
        data.tenant_id,
        data.outlet_id,
        data.inventory_item_id,
        JSON.stringify({ current_stock: data.current_stock, order_id: data.order_id }),
        JSON.stringify({ order_id: data.order_id }),
      ],
    );

    const managers = await client.query(
      `
      SELECT DISTINCT u.id
        FROM users u
        JOIN user_role_assignments ura
          ON ura.user_id = u.id
         AND ura.tenant_id = u.tenant_id
       WHERE u.tenant_id = $1
         AND ura.outlet_id = $2
         AND ura.role_key IN ('manager','owner')
         AND u.is_active = true
         AND u.is_blocked = false
      `,
      [data.tenant_id, data.outlet_id],
    );

    if (managers.rows.length === 0) {
      await client.query(
        `
        INSERT INTO notifications (id, tenant_id, type, title, body, created_at)
        VALUES (gen_random_uuid(), $1, 'inventory_alert', $2, $3, now())
        `,
        [
          data.tenant_id,
          "Negative stock detected",
          JSON.stringify({
            outlet_id: data.outlet_id,
            inventory_item_id: data.inventory_item_id,
            current_stock: data.current_stock,
            order_id: data.order_id,
          }),
        ],
      );
    } else {
      for (const mgr of managers.rows as { id: string }[]) {
        await client.query(
          `
          INSERT INTO notifications (id, tenant_id, type, title, body, recipient_user_id, created_at)
          VALUES (gen_random_uuid(), $1, 'inventory_alert', $2, $3, $4, now())
          `,
          [
            data.tenant_id,
            "Negative stock detected",
            JSON.stringify({
              outlet_id: data.outlet_id,
              inventory_item_id: data.inventory_item_id,
              current_stock: data.current_stock,
              order_id: data.order_id,
            }),
            mgr.id,
          ],
        );
      }
    }

    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Helper to enqueue an order for deduction.
 * Called from the Payment API once an order is marked as paid.
 */
export async function enqueueInventoryDeduction(data: DeductionJobData & { hlc_timestamp?: string }) {
  await inventoryQueue.add('deduct', data, {
    attempts: 5,
    backoff: { type: 'exponential', delay: 2000 },
    removeOnComplete: true,
  });
}

/** Phase 7: HLC comparator for deterministic ordering */
function hlcCompare(a: string, b: string): number {
  return a.localeCompare(b);
}
