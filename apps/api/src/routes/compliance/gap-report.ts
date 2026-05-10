/**
 * B-032 — FBR compliance gap report
 *
 * When FBR is toggled OFF→ON, surfaces the off-window period with
 * dates, order count, total revenue, and gap revenue (orders placed
 * while FBR was disabled). Exportable to CSV.
 */
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { withTenant, sql } from '@pos/db/client';

export default async function complianceGapRoutes(fastify: FastifyInstance) {
  /**
   * GET /api/v1/compliance/gap-report
   *
   * Query: ?outlet_id=<uuid>
   *
   * Returns periods where FBR was disabled, with metrics per window.
   */
  fastify.get('/gap-report', async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { outlet_id } = (request as any).query as { outlet_id?: string };

    return withTenant(
      tenantId, userId, roleKeys[0]!, outletScope,
      async (db) => {
        // Get FBR toggle history from audit_logs
        const toggleHistory = await db.execute(sql`
          SELECT
            occurred_at,
            after_state->>'fbr_enabled' as fbr_enabled,
            after_state->>'toggled_by' as toggled_by,
            resource_id as outlet_id
          FROM audit_logs
          WHERE tenant_id = ${tenantId}
            AND module = 'compliance'
            AND action IN ('fbr_toggle_on', 'fbr_toggle_off', 'update_compliance')
            ${outlet_id ? sql`AND resource_id = ${outlet_id}` : sql``}
          ORDER BY occurred_at ASC
        `);

        // Build off-windows
        const offWindows: Array<{
          off_at: string;
          on_at: string | null;
          duration_hours: number;
          order_count: number;
          total_revenue_pkr: number;
          outlet_id: string | null;
        }> = [];

        let currentOff: { off_at: string; outlet_id: string | null } | null = null;

        for (const row of toggleHistory.rows as any[]) {
          if (row.fbr_enabled === 'false') {
            currentOff = { off_at: row.occurred_at, outlet_id: row.outlet_id };
          } else if (row.fbr_enabled === 'true' && currentOff) {
            offWindows.push({
              off_at: currentOff.off_at,
              on_at: row.occurred_at,
              duration_hours: Math.round(
                (new Date(row.occurred_at).getTime() - new Date(currentOff.off_at).getTime()) / 3600000 * 10
              ) / 10,
              order_count: 0,
              total_revenue_pkr: 0,
              outlet_id: currentOff.outlet_id,
            });
            currentOff = null;
          }
        }

        // If currently off, add open window
        if (currentOff) {
          offWindows.push({
            off_at: currentOff.off_at,
            on_at: null,
            duration_hours: Math.round(
              (Date.now() - new Date(currentOff.off_at).getTime()) / 3600000 * 10
            ) / 10,
            order_count: 0,
            total_revenue_pkr: 0,
            outlet_id: currentOff.outlet_id,
          });
        }

        // Enrich each window with order metrics
        for (const window of offWindows) {
          const metrics = await db.execute(sql`
            SELECT
              COUNT(*)::int as order_count,
              COALESCE(SUM(total_pkr), 0)::numeric as total_revenue_pkr
            FROM orders
            WHERE tenant_id = ${tenantId}
              AND created_at >= ${window.off_at}::timestamptz
              ${window.on_at ? sql`AND created_at < ${window.on_at}::timestamptz` : sql``}
              ${window.outlet_id ? sql`AND outlet_id = ${window.outlet_id}` : sql``}
              AND status NOT IN ('voided', 'cancelled')
          `);

          const row = metrics.rows[0] as any;
          window.order_count = row?.order_count ?? 0;
          window.total_revenue_pkr = parseFloat(row?.total_revenue_pkr ?? '0');
        }

        // Summary
        const totalGapOrders = offWindows.reduce((sum, w) => sum + w.order_count, 0);
        const totalGapRevenue = offWindows.reduce((sum, w) => sum + w.total_revenue_pkr, 0);
        const totalGapHours = offWindows.reduce((sum, w) => sum + w.duration_hours, 0);

        return {
          summary: {
            total_off_windows: offWindows.length,
            total_gap_hours: Math.round(totalGapHours * 10) / 10,
            total_gap_orders: totalGapOrders,
            total_gap_revenue_pkr: Math.round(totalGapRevenue),
            currently_off: currentOff !== null,
          },
          windows: offWindows,
        };
      },
    );
  });

  /**
   * GET /api/v1/compliance/gap-report/csv
   *
   * CSV export of the compliance gap report.
   */
  fastify.get('/gap-report/csv', async (request: FastifyRequest, reply) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { outlet_id } = (request as any).query as { outlet_id?: string };

    return withTenant(
      tenantId, userId, roleKeys[0]!, outletScope,
      async (db) => {
        // Get all orders without FBR fiscal invoice
        const gapOrders = await db.execute(sql`
          SELECT
            o.id, o.bill_number, o.order_type, o.total_pkr,
            o.created_at, o.outlet_id, out.name as outlet_name
          FROM orders o
          LEFT JOIN outlets out ON o.outlet_id = out.id
          LEFT JOIN fiscal_invoices fi ON o.id = fi.order_id AND fi.authority = 'FBR' AND fi.status = 'submitted'
          WHERE o.tenant_id = ${tenantId}
            AND fi.id IS NULL
            AND o.status NOT IN ('voided', 'cancelled')
            ${outlet_id ? sql`AND o.outlet_id = ${outlet_id}` : sql``}
          ORDER BY o.created_at DESC
          LIMIT 10000
        `);

        const csvLines = [
          'Bill Number,Order Type,Total PKR,Date,Outlet,FBR Status',
        ];

        for (const row of gapOrders.rows as any[]) {
          csvLines.push([
            row.bill_number,
            row.order_type,
            row.total_pkr,
            new Date(row.created_at).toISOString(),
            row.outlet_name ?? row.outlet_id,
            'NOT SUBMITTED',
          ].join(','));
        }

        reply.header('Content-Type', 'text/csv');
        reply.header('Content-Disposition', `attachment; filename="compliance-gap-${tenantId}.csv"`);
        return csvLines.join('\n');
      },
    );
  });
}
