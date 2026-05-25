/**
 * Inter-Branch Stock Transfers — TRANSFORMATION_PLAN Phase 6
 * POST /transfers (create draft)
 * POST /transfers/:id/dispatch
 * POST /transfers/:id/receive
 * POST /transfers/:id/resolve-discrepancy
 */
import type { FastifyPluginAsync } from "fastify";
import { getPool } from "@pos/db/client";
import {
  CreateTransferSchema,
  DispatchTransferSchema,
  ReceiveTransferSchema,
  ResolveDiscrepancySchema,
} from "@pos/validators/api/transfers";
import { auditWrite } from "../../middleware/audit-write.js";

export const registerTransferRoutes: FastifyPluginAsync = async (fastify) => {
  // ── Create draft transfer ──────────────────────────────────────────────
  fastify.post("/transfers", async (request, reply) => {
    const { tenantId, id: userId } = request.authUser;
    const body = CreateTransferSchema.parse(request.body);

    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const { rows: trRows } = await client.query(
        `INSERT INTO stock_transfers (tenant_id, from_outlet_id, to_outlet_id, status, created_at, updated_at)
         VALUES ($1, $2, $3, 'draft', now(), now()) RETURNING *`,
        [tenantId, body.from_outlet_id, body.to_outlet_id],
      );
      const transfer = trRows[0];

      for (const item of body.items) {
        // Snapshot sender WAC at creation time
        const wacRes = await client.query(
          `SELECT wavg_cost_per_base_unit FROM inventory_item_outlets
           WHERE inventory_item_id = $1 AND outlet_id = $2 AND tenant_id = $3 AND is_active = true LIMIT 1`,
          [item.inventory_item_id, body.from_outlet_id, tenantId],
        );
        const wac = Number((wacRes.rows[0] as any)?.wavg_cost_per_base_unit ?? 0);

        await client.query(
          `INSERT INTO stock_transfer_lines (tenant_id, transfer_id, inventory_item_id, dispatched_qty, dispatched_wac)
           VALUES ($1, $2, $3, $4, $5)`,
          [tenantId, transfer.id, item.inventory_item_id, item.dispatched_qty, wac],
        );
      }

      await auditWrite(client as any, {
        tenant_id: tenantId,
        actor_type: "user",
        actor_id: userId,
        outlet_id: body.from_outlet_id,
        module: "inventory",
        action: "stock:transfer_draft_created",
        resource_type: "stock_transfer",
        resource_id: transfer.id,
        after_state: { to_outlet_id: body.to_outlet_id, items: body.items.length },
      });

      await client.query("COMMIT");
      return reply.code(201).send({ success: true, data: transfer });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  });

  // ── Dispatch ────────────────────────────────────────────────────────────
  fastify.post("/transfers/:id/dispatch", async (request, reply) => {
    const { tenantId, id: userId } = request.authUser;
    const { id } = (request as any).params as { id: string };

    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const trRes = await client.query(
        `SELECT id, from_outlet_id, to_outlet_id, status FROM stock_transfers
         WHERE id = $1 AND tenant_id = $2 LIMIT 1`,
        [id, tenantId],
      );
      const transfer = trRes.rows[0] as Record<string, unknown> | undefined;
      if (!transfer) {
        await client.query("ROLLBACK");
        return reply.code(404).send({ error: { code: "NOT_FOUND", message: "Transfer not found." } });
      }
      if (transfer.status !== "draft") {
        await client.query("ROLLBACK");
        return reply.code(422).send({ error: { code: "NOT_DRAFT", message: "Only draft transfers can be dispatched." } });
      }

      const linesRes = await client.query(
        `SELECT id, inventory_item_id, dispatched_qty, dispatched_wac FROM stock_transfer_lines
         WHERE transfer_id = $1 AND tenant_id = $2`,
        [id, tenantId],
      );
      const lines = linesRes.rows as Record<string, unknown>[];

      // Deduct from sender stock at sender WAC; create IN_TRANSIT movement
      const wacSnapshot: Record<string, number> = {};
      for (const line of lines) {
        const itemId = String(line.inventory_item_id);
        const qty = Number(line.dispatched_qty);
        const wac = Number(line.dispatched_wac);
        wacSnapshot[itemId] = wac;

        await client.query(
          `UPDATE inventory_item_outlets SET current_stock = current_stock - $1, updated_at = now()
           WHERE inventory_item_id = $2 AND outlet_id = $3 AND tenant_id = $4 AND is_active = true`,
          [qty, itemId, transfer.from_outlet_id, tenantId],
        );

        await client.query(
          `INSERT INTO inventory_movements (
             id, tenant_id, outlet_id, inventory_item_id, movement_type, direction, qty,
             cost_at_movement, reason, performed_by, location_type, transfer_id
           ) VALUES (gen_random_uuid(), $1, $2, $3, 'transfer_dispatch', 'out', $4, $5, 'Inter-branch dispatch', $6, 'branch', $7)`,
          [tenantId, transfer.from_outlet_id, itemId, qty, wac, userId, id],
        );

        // Increment IN_TRANSIT
        await client.query(
          `INSERT INTO inventory_movements (
             id, tenant_id, outlet_id, inventory_item_id, movement_type, direction, qty,
             cost_at_movement, reason, performed_by, location_type, transfer_id
           ) VALUES (gen_random_uuid(), $1, $2, $3, 'transfer_in_transit', 'in', $4, $5, 'In transit to receiver', $6, 'in_transit', $7)`,
          [tenantId, transfer.to_outlet_id, itemId, qty, wac, userId, id],
        );
      }

      await client.query(
        `UPDATE stock_transfers
         SET status = 'in_transit', dispatched_by = $1, dispatched_at = now(),
             sender_wac_snapshot = $2, updated_at = now()
         WHERE id = $3 AND tenant_id = $4`,
        [userId, JSON.stringify(wacSnapshot), id, tenantId],
      );

      await auditWrite(client as any, {
        tenant_id: tenantId,
        actor_type: "user",
        actor_id: userId,
        outlet_id: String(transfer.from_outlet_id),
        module: "inventory",
        action: "stock:transfer_dispatched",
        resource_type: "stock_transfer",
        resource_id: id,
        after_state: { items: lines.length, wac_snapshot: wacSnapshot },
      });

      await client.query("COMMIT");
      return reply.code(200).send({ success: true });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  });

  // ── Receive ────────────────────────────────────────────────────────────
  fastify.post("/transfers/:id/receive", async (request, reply) => {
    const { tenantId, id: userId } = request.authUser;
    const { id } = (request as any).params as { id: string };
    const body = ReceiveTransferSchema.parse(request.body);

    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const trRes = await client.query(
        `SELECT id, from_outlet_id, to_outlet_id, status, sender_wac_snapshot FROM stock_transfers
         WHERE id = $1 AND tenant_id = $2 LIMIT 1`,
        [id, tenantId],
      );
      const transfer = trRes.rows[0] as Record<string, unknown> | undefined;
      if (!transfer) {
        await client.query("ROLLBACK");
        return reply.code(404).send({ error: { code: "NOT_FOUND", message: "Transfer not found." } });
      }
      if (transfer.status !== "in_transit") {
        await client.query("ROLLBACK");
        return reply.code(422).send({ error: { code: "NOT_IN_TRANSIT", message: "Only in-transit transfers can be received." } });
      }

      const wacSnapshot = (transfer.sender_wac_snapshot as Record<string, number>) ?? {};
      let hasDiscrepancy = false;

      for (const rl of body.received_lines) {
        const lineRes = await client.query(
          `SELECT id, inventory_item_id, dispatched_qty, dispatched_wac FROM stock_transfer_lines
           WHERE id = $1 AND transfer_id = $2 AND tenant_id = $3 LIMIT 1`,
          [rl.line_id, id, tenantId],
        );
        const line = lineRes.rows[0] as Record<string, unknown> | undefined;
        if (!line) {
          await client.query("ROLLBACK");
          return reply.code(404).send({ error: { code: "LINE_NOT_FOUND", message: `Line ${rl.line_id} not found.` } });
        }

        const itemId = String(line.inventory_item_id);
        const dispatchedQty = Number(line.dispatched_qty);
        const receivedQty = Number(rl.received_qty);
        const discrepancy = dispatchedQty - receivedQty;
        const wac = wacSnapshot[itemId] ?? Number(line.dispatched_wac);

        await client.query(
          `UPDATE stock_transfer_lines
           SET received_qty = $1, discrepancy_qty = $2
           WHERE id = $3 AND tenant_id = $4`,
          [receivedQty, discrepancy, rl.line_id, tenantId],
        );

        if (discrepancy > 0) hasDiscrepancy = true;

        // Decrement IN_TRANSIT
        await client.query(
          `INSERT INTO inventory_movements (
             id, tenant_id, outlet_id, inventory_item_id, movement_type, direction, qty,
             cost_at_movement, reason, performed_by, location_type, transfer_id
           ) VALUES (gen_random_uuid(), $1, $2, $3, 'transfer_in_transit_clear', 'out', $4, $5, 'In transit cleared on receive', $6, 'in_transit', $7)`,
          [tenantId, transfer.to_outlet_id, itemId, dispatchedQty, wac, userId, id],
        );

        // Ingest into receiver at sender WAC
        if (receivedQty > 0) {
          await client.query(
            `UPDATE inventory_item_outlets SET current_stock = current_stock + $1, updated_at = now()
             WHERE inventory_item_id = $2 AND outlet_id = $3 AND tenant_id = $4 AND is_active = true`,
            [receivedQty, itemId, transfer.to_outlet_id, tenantId],
          );

          await client.query(
            `INSERT INTO inventory_movements (
               id, tenant_id, outlet_id, inventory_item_id, movement_type, direction, qty,
               cost_at_movement, reason, performed_by, location_type, transfer_id
             ) VALUES (gen_random_uuid(), $1, $2, $3, 'transfer_receipt', 'in', $4, $5, 'Inter-branch receipt at sender WAC', $6, 'branch', $7)`,
            [tenantId, transfer.to_outlet_id, itemId, receivedQty, wac, userId, id],
          );
        }
      }

      await client.query(
        `UPDATE stock_transfers
         SET status = $1, received_by = $2, received_at = now(), updated_at = now()
         WHERE id = $3 AND tenant_id = $4`,
        [hasDiscrepancy ? "received_with_discrepancy" : "received", userId, id, tenantId],
      );

      await auditWrite(client as any, {
        tenant_id: tenantId,
        actor_type: "user",
        actor_id: userId,
        outlet_id: String(transfer.to_outlet_id),
        module: "inventory",
        action: "stock:receipt",
        resource_type: "stock_transfer",
        resource_id: id,
        after_state: { has_discrepancy: hasDiscrepancy },
      });

      await client.query("COMMIT");
      return reply.code(200).send({ success: true, has_discrepancy: hasDiscrepancy });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  });

  // ── Resolve discrepancy ─────────────────────────────────────────────────
  fastify.post("/transfers/:id/resolve-discrepancy", async (request, reply) => {
    const { tenantId, id: userId, roleKeys } = request.authUser;
    const { id } = (request as any).params as { id: string };
    const body = ResolveDiscrepancySchema.parse(request.body);

    // Manager or owner only
    if (!roleKeys.some((r) => ["manager", "owner", "admin"].includes(r))) {
      return reply.code(403).send({ error: { code: "FORBIDDEN", message: "Manager role required." } });
    }

    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const trRes = await client.query(
        `SELECT id, status, to_outlet_id FROM stock_transfers
         WHERE id = $1 AND tenant_id = $2 LIMIT 1`,
        [id, tenantId],
      );
      const transfer = trRes.rows[0] as Record<string, unknown> | undefined;
      if (!transfer) {
        await client.query("ROLLBACK");
        return reply.code(404).send({ error: { code: "NOT_FOUND", message: "Transfer not found." } });
      }
      if (transfer.status !== "received_with_discrepancy") {
        await client.query("ROLLBACK");
        return reply.code(422).send({ error: { code: "NO_DISCREPANCY", message: "No open discrepancy to resolve." } });
      }

      const lineRes = await client.query(
        `SELECT id, inventory_item_id, dispatched_qty, received_qty, discrepancy_qty, dispatched_wac
         FROM stock_transfer_lines
         WHERE id = $1 AND transfer_id = $2 AND tenant_id = $3 LIMIT 1`,
        [body.line_id, id, tenantId],
      );
      const line = lineRes.rows[0] as Record<string, unknown> | undefined;
      if (!line) {
        await client.query("ROLLBACK");
        return reply.code(404).send({ error: { code: "LINE_NOT_FOUND", message: "Line not found." } });
      }
      if (Number(line.discrepancy_qty ?? 0) <= 0) {
        await client.query("ROLLBACK");
        return reply.code(422).send({ error: { code: "NO_DISCREPANCY", message: "This line has no discrepancy." } });
      }

      await client.query(
        `UPDATE stock_transfer_lines
         SET discrepancy_resolved_by = $1, resolution_reason = $2, updated_at = now()
         WHERE id = $3 AND tenant_id = $4`,
        [userId, body.resolution_reason, body.line_id, tenantId],
      );

      await client.query(
        `UPDATE stock_transfers SET status = 'received', updated_at = now()
         WHERE id = $1 AND tenant_id = $2`,
        [id, tenantId],
      );

      await auditWrite(client as any, {
        tenant_id: tenantId,
        actor_type: "user",
        actor_id: userId,
        outlet_id: String(transfer.to_outlet_id),
        module: "inventory",
        action: "stock:transfer_disputed",
        resource_type: "stock_transfer",
        resource_id: id,
        after_state: {
          line_id: body.line_id,
          discrepancy_qty: line.discrepancy_qty,
          resolution_reason: body.resolution_reason,
        },
      });

      await client.query("COMMIT");
      return reply.code(200).send({ success: true });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  });
};
