/**
 * Sync Conflict Resolution — TRANSFORMATION_PLAN Phase 7
 * POST /api/v1/sync/conflicts/:id/resolve
 *
 * Branch Manager reviews a conflicting order and chooses keep, refund, or correct.
 * Emits sync:conflict_resolved audit event.
 */
import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import { getPool } from "@pos/db/client";
import { auditWrite } from "../../middleware/audit-write.js";

const ResolveConflictSchema = z.object({
  action: z.enum(["keep", "refund", "correct"]),
  reason: z.string().min(1).max(500),
  corrected_payload: z.record(z.unknown()).optional(),
});

export async function registerConflictResolutionRoutes(fastify: FastifyInstance) {
  fastify.post("/conflicts/:id/resolve", async (request: FastifyRequest, reply) => {
    const { tenantId, id: userId, roleKeys } = request.authUser;
    const { id: conflictId } = (request as any).params as { id: string };
    const body = ResolveConflictSchema.parse(request.body);

    // Manager or owner only
    if (!roleKeys.some((r) => ["manager", "owner", "admin"].includes(r))) {
      return reply.code(403).send({ error: { code: "FORBIDDEN", message: "Manager role required." } });
    }

    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const conflictRes = await client.query(
        `SELECT id, tenant_id, record_id, table_name, device_payload, server_payload, resolution
         FROM conflict_logs
         WHERE id = $1 AND tenant_id = $2
         LIMIT 1`,
        [conflictId, tenantId],
      );
      const conflict = conflictRes.rows[0] as Record<string, unknown> | undefined;
      if (!conflict) {
        await client.query("ROLLBACK");
        return reply.code(404).send({ error: { code: "NOT_FOUND", message: "Conflict log not found." } });
      }

      if (String(conflict.resolution) !== "version_conflict") {
        await client.query("ROLLBACK");
        return reply.code(422).send({ error: { code: "ALREADY_RESOLVED", message: "This conflict has already been resolved." } });
      }

      const recordId = String(conflict.record_id);
      const tableName = String(conflict.table_name);

      if (tableName === "orders") {
        if (body.action === "keep") {
          // Accept server version — revert order from conflict to its prior server state
          await client.query(
            `UPDATE orders SET status = 'open', updated_at = now()
             WHERE id = $1 AND tenant_id = $2`,
            [recordId, tenantId],
          );
        } else if (body.action === "refund") {
          // Mark as refunded
          await client.query(
            `UPDATE orders SET status = 'refunded', updated_at = now()
             WHERE id = $1 AND tenant_id = $2`,
            [recordId, tenantId],
          );
        } else if (body.action === "correct" && body.corrected_payload) {
          // Apply corrected payload selectively
          const safeKeys = [
            "status", "subtotal_pkr", "discount_pkr", "discount_pct",
            "gst_pct", "gst_pkr", "service_charge_pct", "service_charge_pkr",
            "total_pkr", "paid_pkr", "change_pkr", "remarks",
          ];
          const corrections = Object.entries(body.corrected_payload).filter(
            ([k]) => safeKeys.includes(k),
          );
          if (corrections.length > 0) {
            const setClause = corrections.map(([k], i) => `"${k}" = $${i + 1}`).join(", ");
            const values = corrections.map(([, v]) => v);
            await client.query(
              `UPDATE orders SET ${setClause}, updated_at = now()
               WHERE id = $${values.length + 1} AND tenant_id = $${values.length + 2}`,
              [...values, recordId, tenantId],
            );
          }
        }
      }

      // Mark conflict log as resolved
      await client.query(
        `UPDATE conflict_logs
         SET resolution = $1, resolved_by = $2, resolved_at = now()
         WHERE id = $3 AND tenant_id = $4`,
        [`resolved_${body.action}`, userId, conflictId, tenantId],
      );

      await auditWrite(client as any, {
        tenant_id: tenantId,
        actor_type: "user",
        actor_id: userId,
        module: "sync",
        action: "sync:conflict_resolved",
        resource_type: tableName,
        resource_id: recordId,
        after_state: {
          conflict_id: conflictId,
          action: body.action,
          reason: body.reason,
        },
      });

      await client.query("COMMIT");
      return reply.code(200).send({ success: true, action: body.action });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  });
}
