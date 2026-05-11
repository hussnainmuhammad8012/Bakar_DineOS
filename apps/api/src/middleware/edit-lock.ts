/**
 * Edit Lock middleware — acquire/release optimistic locks on orders.
 * Prevents concurrent editing collisions between cashier and waiter.
 */
import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { getPool } from "@pos/db/client";

const LOCK_TTL_MS = 60_000;

export function registerEditLockManager(fastify: FastifyInstance): void {
  // Acquire lock
  fastify.post<{ Params: { id: string } }>(
    "/api/v1/orders/:id/edit-lock",
    async (request, reply) => {
      const orderId = request.params.id;
      const userId = request.authUser.id;
      const pool = getPool();
      const { rows } = await pool.query(
        "UPDATE orders SET edit_lock_holder = $1, edit_lock_expires = NOW() + INTERVAL '1 minute' WHERE id = $2 RETURNING edit_lock_holder",
        [userId, orderId],
      );
      if (rows.length === 0) return reply.code(404).send({ error: "Order not found" });
      return { locked: true, expires_at: new Date(Date.now() + LOCK_TTL_MS).toISOString() };
    },
  );

  // Release lock
  fastify.delete<{ Params: { id: string } }>(
    "/api/v1/orders/:id/edit-lock",
    async (request, reply) => {
      const orderId = request.params.id;
      const pool = getPool();
      await pool.query(
        "UPDATE orders SET edit_lock_holder = NULL, edit_lock_expires = NULL WHERE id = $1",
        [orderId],
      );
      return { unlocked: true };
    },
  );

  // Request takeover (notify current holder)
  fastify.post<{ Params: { id: string } }>(
    "/api/v1/orders/:id/edit-lock/takeover",
    async (request, reply) => {
      const orderId = request.params.id;
      const pool = getPool();
      const { rows } = await pool.query(
        "SELECT edit_lock_holder FROM orders WHERE id = $1",
        [orderId],
      );
      if (rows.length === 0) return reply.code(404).send({ error: "Order not found" });
      const currentHolder = rows[0].edit_lock_holder as string | null;
      if (!currentHolder) return reply.code(400).send({ error: "Order is not currently locked" });
      // TODO: emit websocket notification to currentHolder
      return { takeover_requested: true, current_holder: currentHolder };
    },
  );
}
