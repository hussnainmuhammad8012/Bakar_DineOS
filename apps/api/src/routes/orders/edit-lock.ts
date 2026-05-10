import type { FastifyPluginAsync } from "fastify";
import { getRedis } from "../../redis.ts";
import { getPool, withTenant, sql } from "@pos/db/client";
import { randomUUID } from "crypto";

const LOCK_TTL_SEC = 60;

function lockKey(tenantId: string, orderId: string): string {
  return `order-edit-lock:${tenantId}:${orderId}`;
}

export const registerOrderEditLockRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post("/:id/lock", async (request, reply) => {
    const { tenantId, id: userId, outletScope } = request.authUser;
    const { id } = (request as any).params as { id: string };
    const redis = getRedis();
    const key = lockKey(tenantId, id);
    const value = JSON.stringify({ user_id: userId, outlet_id: outletScope ?? null, acquired_at: new Date().toISOString() });
    const ok = await redis.set(key, value, "EX", LOCK_TTL_SEC, "NX");
    if (ok !== "OK") {
      const existing = await redis.get(key);
      return reply.code(409).send({ error: { code: "ORDER_EDIT_LOCKED", message: "Order is currently locked.", lock: existing ? JSON.parse(existing) : null } });
    }

    // Persist to DB for cross-session / durability (MISSING_FEATURES_REGISTER §8)
    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const expiresAt = new Date(Date.now() + LOCK_TTL_SEC * 1000);
      await client.query(
        `INSERT INTO edit_locks (id, tenant_id, order_id, holder_user_id, holder_terminal_id, acquired_at, expires_at)
         VALUES ($1, $2, $3, $4, $5, now(), $6)
         ON CONFLICT (order_id)
         DO UPDATE SET
           holder_user_id = EXCLUDED.holder_user_id,
           holder_terminal_id = EXCLUDED.holder_terminal_id,
           acquired_at = EXCLUDED.acquired_at,
           expires_at = EXCLUDED.expires_at,
           takeover_requested_by = NULL,
           takeover_requested_at = NULL`,
        [randomUUID(), tenantId, id, userId, request.authUser?.deviceId ?? null, expiresAt],
      );
      await client.query(
        `UPDATE orders
         SET edit_lock_holder = $1, edit_lock_expires = $2, updated_at = now()
         WHERE id = $3 AND tenant_id = $4`,
        [userId, expiresAt, id, tenantId],
      );
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK");
      // Log but don't fail the Redis lock
      request.log.error({ err }, "edit_lock DB persistence failed");
    } finally {
      client.release();
    }

    const io = (fastify as any).io;
    if (io) {
      io.to(`ns:tenant:${tenantId}`).emit("order:lock_changed", {
        order_id: id,
        locked: true,
        lock_owner_user_id: userId,
        expires_at: new Date(Date.now() + LOCK_TTL_SEC * 1000).toISOString(),
      });
    }
    return { locked: true, ttl_sec: LOCK_TTL_SEC };
  });

  fastify.delete("/:id/lock", async (request, reply) => {
    const { tenantId, id: userId } = request.authUser;
    const { id } = (request as any).params as { id: string };
    const redis = getRedis();
    const key = lockKey(tenantId, id);
    const existing = await redis.get(key);
    if (!existing) return { locked: false };

    const parsed = JSON.parse(existing) as { user_id?: string };
    if (parsed.user_id && parsed.user_id !== userId) {
      return reply.code(403).send({ error: { code: "LOCK_OWNED_BY_OTHER_USER", message: "Only lock owner can release this lock." } });
    }
    await redis.del(key);

    // Clear DB lock record
    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        `DELETE FROM edit_locks WHERE order_id = $1 AND tenant_id = $2`,
        [id, tenantId],
      );
      await client.query(
        `UPDATE orders
         SET edit_lock_holder = NULL, edit_lock_expires = NULL, updated_at = now()
         WHERE id = $1 AND tenant_id = $2`,
        [id, tenantId],
      );
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK");
      request.log.error({ err }, "edit_unlock DB persistence failed");
    } finally {
      client.release();
    }

    const io = (fastify as any).io;
    if (io) {
      io.to(`ns:tenant:${tenantId}`).emit("order:lock_changed", {
        order_id: id,
        locked: false,
        lock_owner_user_id: null,
        expires_at: null,
      });
    }
    return { locked: false };
  });

  fastify.get("/:id/lock", async (request) => {
    const { tenantId } = request.authUser;
    const { id } = (request as any).params as { id: string };
    const redis = getRedis();
    const key = lockKey(tenantId, id);
    const ttl = await redis.ttl(key);
    const existing = await redis.get(key);
    if (!existing || ttl <= 0) {
      // Fallback to DB if Redis expired but DB still has it
      const pool = getPool();
      const { rows } = await pool.query(
        `SELECT holder_user_id, expires_at FROM edit_locks
         WHERE tenant_id = $1 AND order_id = $2 AND expires_at > now()
         LIMIT 1`,
        [tenantId, id],
      );
      if (rows.length === 0) return { locked: false };
      return { locked: true, ttl_sec: Math.max(0, Math.ceil((new Date(rows[0].expires_at).getTime() - Date.now()) / 1000)), lock: { user_id: rows[0].holder_user_id } };
    }
    return { locked: true, ttl_sec: ttl, lock: JSON.parse(existing) };
  });
};
