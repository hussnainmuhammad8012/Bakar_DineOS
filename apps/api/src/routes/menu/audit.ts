/**
 * Menu Audit Log Routes (Task 19)
 * Part of D-003 Brand-Level Menu Manager
 *
 * Provides filtered audit log viewing and CSV export for all menu operations:
 * - menu:version:publish
 * - menu:version:push
 * - menu:version:apply
 * - menu:version:rollback
 * - menu:override:create
 * - menu:override:delete
 */

import type { FastifyInstance, FastifyRequest } from 'fastify';
import { withTenant, sql } from '@pos/db/client';

interface AuthUser {
  tenantId: string;
  id: string;
  roleKeys: string[];
  outletScope: string;
}

const MENU_ACTIONS = [
  'menu:version:publish',
  'menu:version:push',
  'menu:version:apply',
  'menu:version:rollback',
  'menu:override:create',
  'menu:override:delete',
];

export default async function menuAuditRoutes(fastify: FastifyInstance) {
  /**
   * GET /menu/audit
   * Query string: ?from=ISO&to=ISO&userId=&outletId=&action=&page=1&pageSize=50
   *
   * Returns paginated audit log entries for all menu operations.
   * Requires brand_hq or owner role.
   */
  fastify.get('/audit', async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser as AuthUser;

    if (!roleKeys.includes('brand_hq') && !roleKeys.includes('owner')) {
      throw { statusCode: 403, message: 'Requires brand_hq or owner role.' };
    }

    const query = (request.query as Record<string, string>);
    const from      = query.from      || null;
    const to        = query.to        || null;
    const filterUser = query.userId   || null;
    const action    = query.action    || null;
    const page      = Math.max(1, parseInt(query.page || '1', 10));
    const pageSize  = Math.min(200, Math.max(1, parseInt(query.pageSize || '50', 10)));
    const offset    = (page - 1) * pageSize;

    // Validate action filter against known menu actions
    if (action && !MENU_ACTIONS.includes(action)) {
      throw { statusCode: 400, message: `Invalid action. Must be one of: ${MENU_ACTIONS.join(', ')}` };
    }

    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      const rows = await db.execute(sql`
        SELECT
          al.id,
          al.action,
          al.module,
          al.resource_type,
          al.resource_id,
          al.metadata,
          al.ip_address,
          al.created_at,
          u.name  AS actor_name,
          u.email AS actor_email
        FROM audit_logs al
        LEFT JOIN users u ON al.actor_id = u.id
        WHERE al.tenant_id = ${tenantId}
          AND al.module = 'menu'
          AND (${action} IS NULL OR al.action = ${action})
          AND (${filterUser} IS NULL OR al.actor_id = ${filterUser}::uuid)
          AND (${from} IS NULL OR al.created_at >= ${from}::timestamptz)
          AND (${to}   IS NULL OR al.created_at <= ${to}::timestamptz)
        ORDER BY al.created_at DESC
        LIMIT ${pageSize} OFFSET ${offset}
      `);

      const countRow = await db.execute(sql`
        SELECT COUNT(*) AS total
        FROM audit_logs al
        WHERE al.tenant_id = ${tenantId}
          AND al.module = 'menu'
          AND (${action} IS NULL OR al.action = ${action})
          AND (${filterUser} IS NULL OR al.actor_id = ${filterUser}::uuid)
          AND (${from} IS NULL OR al.created_at >= ${from}::timestamptz)
          AND (${to}   IS NULL OR al.created_at <= ${to}::timestamptz)
      `);

      const total = parseInt((countRow.rows[0] as any).total, 10);

      return {
        data: rows.rows,
        pagination: {
          page,
          pageSize,
          total,
          totalPages: Math.ceil(total / pageSize),
        },
      };
    });
  });

  /**
   * GET /menu/audit/export.csv
   * Same filters as /menu/audit but streams a CSV response (max 10,000 rows).
   */
  fastify.get('/audit/export.csv', async (request: FastifyRequest, reply) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser as AuthUser;

    if (!roleKeys.includes('brand_hq') && !roleKeys.includes('owner')) {
      throw { statusCode: 403, message: 'Requires brand_hq or owner role.' };
    }

    const query     = (request.query as Record<string, string>);
    const from      = query.from      || null;
    const to        = query.to        || null;
    const filterUser = query.userId   || null;
    const action    = query.action    || null;

    const result = await withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      return db.execute(sql`
        SELECT
          al.id,
          al.action,
          al.resource_type,
          al.resource_id,
          al.metadata::text AS metadata,
          al.ip_address,
          al.created_at,
          u.name  AS actor_name,
          u.email AS actor_email
        FROM audit_logs al
        LEFT JOIN users u ON al.actor_id = u.id
        WHERE al.tenant_id = ${tenantId}
          AND al.module = 'menu'
          AND (${action} IS NULL OR al.action = ${action})
          AND (${filterUser} IS NULL OR al.actor_id = ${filterUser}::uuid)
          AND (${from} IS NULL OR al.created_at >= ${from}::timestamptz)
          AND (${to}   IS NULL OR al.created_at <= ${to}::timestamptz)
        ORDER BY al.created_at DESC
        LIMIT 10000
      `);
    });

    const headers = ['id', 'action', 'resource_type', 'resource_id', 'actor_name', 'actor_email', 'ip_address', 'created_at', 'metadata'];
    const csvLines: string[] = [headers.join(',')];

    for (const row of (result as any).rows) {
      csvLines.push(
        headers
          .map((h) => {
            const val = (row as any)[h] ?? '';
            // Escape commas and quotes in CSV
            const str = String(val).replace(/"/g, '""');
            return str.includes(',') || str.includes('"') || str.includes('\n') ? `"${str}"` : str;
          })
          .join(',')
      );
    }

    reply
      .header('Content-Type', 'text/csv; charset=utf-8')
      .header('Content-Disposition', `attachment; filename="menu-audit-${Date.now()}.csv"`);

    return csvLines.join('\n');
  });
}
