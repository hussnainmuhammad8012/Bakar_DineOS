/**
 * apps/superadmin-api/src/routes/audit/index.ts
 *
 * B-026 — Per-tenant audit viewer endpoint
 *
 * GET  /api/superadmin/v1/audit-logs
 *      ?client_id=&module=&from=&to=&actor=&resource=&page=&limit=
 *
 * GET  /api/superadmin/v1/audit-logs/:id/export.csv
 *      (CSV export of a single audit record)
 *
 * Both endpoints require superadmin auth (enforced by server.ts middleware).
 *
 * Queries the tenant-scoped `audit_logs` table via withSuperadmin() so
 * RLS superadmin_full_access policies apply.
 *
 * Returns paginated results with total count.
 * Max limit = 200 rows per page.
 */
import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { withSuperadmin, sql } from "@pos/db/client";

// ─── Types ────────────────────────────────────────────────────────────────────

interface AuditLogRow {
  id: number | string;
  tenant_id: string;
  occurred_at: string;
  actor_type: string;
  actor_id: string | null;
  outlet_id: string | null;
  module: string;
  action: string;
  resource_type: string | null;
  resource_id: string | null;
  before_state: unknown;
  after_state: unknown;
  ip_address: string | null;
  user_agent: string | null;
  device_id: string | null;
  request_id: string | null;
  pin_override_id: string | null;
  metadata: unknown;
}

// ─── CSV helpers ──────────────────────────────────────────────────────────────

const CSV_COLUMNS: (keyof AuditLogRow)[] = [
  "id",
  "tenant_id",
  "occurred_at",
  "actor_type",
  "actor_id",
  "outlet_id",
  "module",
  "action",
  "resource_type",
  "resource_id",
  "ip_address",
  "user_agent",
  "device_id",
  "request_id",
  "metadata",
];

function escapeCsvField(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = typeof value === "object" ? JSON.stringify(value) : String(value);
  // Wrap in quotes if it contains comma, quote, or newline
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function rowsToCsv(rows: AuditLogRow[]): string {
  const header = CSV_COLUMNS.join(",");
  const lines = rows.map((row) =>
    CSV_COLUMNS.map((col) => escapeCsvField(row[col])).join(","),
  );
  return [header, ...lines].join("\r\n");
}

// ─── Route registration ───────────────────────────────────────────────────────

export default async function auditRoutes(
  fastify: FastifyInstance,
): Promise<void> {
  /**
   * GET /api/superadmin/v1/audit-logs
   *
   * Query params:
   *   client_id  — (required) tenant UUID
   *   module     — filter by module
   *   from       — ISO date lower bound  (occurred_at >= from)
   *   to         — ISO date upper bound  (occurred_at <= to)
   *   actor      — filter by actor_id (UUID)
   *   resource   — filter by resource_type
   *   page       — page number (default 1)
   *   limit      — rows per page (default 50, max 200)
   */
  fastify.get("/", async (request: FastifyRequest, reply: FastifyReply) => {
    const authUser = (request as any).authUser as { id: string } | undefined;
    const superadminId = authUser?.id;
    if (!superadminId) {
      return reply.code(401).send({ error: "unauthorized" });
    }

    const {
      client_id,
      module: moduleFilter,
      from,
      to,
      actor,
      resource,
      page = "1",
      limit = "50",
    } = request.query as Record<string, string | undefined>;

    if (!client_id) {
      return reply.code(400).send({
        error: "validation_error",
        message: "client_id query parameter is required.",
      });
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));
    const offset = (pageNum - 1) * limitNum;

    return withSuperadmin(superadminId, async (db) => {
      // Build WHERE conditions using parameterised SQL fragments
      // We use sql.raw only for the structural parts; values are parameterised.
      const conditions: ReturnType<typeof sql>[] = [
        sql`al.tenant_id = ${client_id}`,
      ];

      if (moduleFilter) {
        conditions.push(sql`al.module = ${moduleFilter}`);
      }
      if (from) {
        conditions.push(sql`al.occurred_at >= ${from}::timestamptz`);
      }
      if (to) {
        conditions.push(sql`al.occurred_at <= ${to}::timestamptz`);
      }
      if (actor) {
        conditions.push(sql`al.actor_id = ${actor}::uuid`);
      }
      if (resource) {
        conditions.push(sql`al.resource_type = ${resource}`);
      }

      // Join all conditions with AND
      const whereClause = conditions.reduce((acc, cond, i) =>
        i === 0 ? cond : sql`${acc} AND ${cond}`,
      );

      const [dataResult, countResult] = await Promise.all([
        db.execute(sql`
            SELECT
              al.id,
              al.tenant_id,
              al.occurred_at,
              al.actor_type,
              al.actor_id,
              al.outlet_id,
              al.module,
              al.action,
              al.resource_type,
              al.resource_id,
              al.before_state,
              al.after_state,
              al.ip_address,
              al.user_agent,
              al.device_id,
              al.request_id,
              al.pin_override_id,
              al.metadata
            FROM audit_logs al
            WHERE ${whereClause}
            ORDER BY al.occurred_at DESC
            LIMIT ${limitNum} OFFSET ${offset}
          `),
        db.execute(sql`
            SELECT COUNT(*) AS total
            FROM audit_logs al
            WHERE ${whereClause}
          `),
      ]);

      const total = Number((countResult.rows[0] as any)?.total ?? 0);

      return reply.send({
        data: dataResult.rows,
        total,
        page: pageNum,
        limit: limitNum,
        pages: Math.ceil(total / limitNum),
      });
    });
  });

  /**
   * GET /api/superadmin/v1/audit-logs/:id/export.csv
   *
   * Returns a single audit log record (or a page of records for a tenant)
   * as a CSV download.
   *
   * If :id is a UUID-like string it fetches a single row.
   * Accepts same query params as the list endpoint for multi-row exports.
   */
  fastify.get(
    "/:id/export.csv",
    async (request: FastifyRequest, reply: FastifyReply) => {
      const authUser = (request as any).authUser as { id: string } | undefined;
      const superadminId = authUser?.id;
      if (!superadminId) {
        return reply.code(401).send({ error: "unauthorized" });
      }

      const { id: recordId } = (request as any).params as { id: string };

      const {
        client_id,
        module: moduleFilter,
        from,
        to,
        actor,
        resource,
        page = "1",
        limit = "200",
      } = request.query as Record<string, string | undefined>;

      return withSuperadmin(superadminId, async (db) => {
        let rows: AuditLogRow[];

        if (client_id) {
          // Multi-row export — same filter logic as the list endpoint
          const pageNum = Math.max(1, parseInt(page, 10) || 1);
          const limitNum = Math.min(
            200,
            Math.max(1, parseInt(limit, 10) || 200),
          );
          const offset = (pageNum - 1) * limitNum;

          const conditions: ReturnType<typeof sql>[] = [
            sql`al.tenant_id = ${client_id}`,
            sql`(al.id = ${recordId}::bigint OR TRUE)`,
          ];

          if (moduleFilter) conditions.push(sql`al.module = ${moduleFilter}`);
          if (from)
            conditions.push(sql`al.occurred_at >= ${from}::timestamptz`);
          if (to) conditions.push(sql`al.occurred_at <= ${to}::timestamptz`);
          if (actor) conditions.push(sql`al.actor_id = ${actor}::uuid`);
          if (resource) conditions.push(sql`al.resource_type = ${resource}`);

          const whereClause = conditions.reduce((acc, cond, i) =>
            i === 0 ? cond : sql`${acc} AND ${cond}`,
          );

          const result = await db.execute(sql`
            SELECT
              al.id, al.tenant_id, al.occurred_at, al.actor_type, al.actor_id,
              al.outlet_id, al.module, al.action, al.resource_type, al.resource_id,
              al.before_state, al.after_state, al.ip_address, al.user_agent,
              al.device_id, al.request_id, al.pin_override_id, al.metadata
            FROM audit_logs al
            WHERE ${whereClause}
            ORDER BY al.occurred_at DESC
            LIMIT ${limitNum} OFFSET ${offset}
          `);
          rows = result.rows as unknown as AuditLogRow[];
        } else {
          // Single record export by numeric ID
          const numericId = parseInt(recordId, 10);
          if (isNaN(numericId)) {
            return reply.code(400).send({
              error: "validation_error",
              message:
                "Provide either a numeric audit log id or a client_id query param.",
            });
          }

          const result = await db.execute(sql`
            SELECT
              al.id, al.tenant_id, al.occurred_at, al.actor_type, al.actor_id,
              al.outlet_id, al.module, al.action, al.resource_type, al.resource_id,
              al.before_state, al.after_state, al.ip_address, al.user_agent,
              al.device_id, al.request_id, al.pin_override_id, al.metadata
            FROM audit_logs al
            WHERE al.id = ${numericId}
            LIMIT 1
          `);

          if (result.rows.length === 0) {
            return reply.code(404).send({
              error: "not_found",
              message: "Audit log record not found.",
            });
          }
          rows = result.rows as unknown as AuditLogRow[];
        }

        const csv = rowsToCsv(rows);
        const filename = `audit-log-${recordId}-${new Date().toISOString().slice(0, 10)}.csv`;

        reply.header("Content-Type", "text/csv; charset=utf-8");
        reply.header(
          "Content-Disposition",
          `attachment; filename="${filename}"`,
        );
        return reply.send(csv);
      });
    },
  );
}
