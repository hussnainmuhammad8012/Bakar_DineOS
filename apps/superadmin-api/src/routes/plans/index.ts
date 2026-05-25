import type { FastifyInstance, FastifyRequest } from 'fastify';
import { getDb, sql } from '@pos/db/client';

export default async function plansRoutes(fastify: FastifyInstance) {
  // GET /api/superadmin/v1/plans
  fastify.get('/', async (_request, reply) => {
    const db = getDb();
    const rows = await db.execute(sql`
      SELECT sp.*,
        (SELECT COUNT(*) FROM clients c WHERE c.subscription_plan_id = sp.id AND c.status != 'cancelled') AS client_count
      FROM subscription_plans sp
      ORDER BY sp.base_price_pkr ASC
    `);
    return reply.send({ data: rows.rows });
  });

  // POST /api/superadmin/v1/plans
  fastify.post('/', async (request: FastifyRequest, reply) => {
    const body = request.body as any;
    const db = getDb();

    const cleanNumber = (val: any, fallback: number): number => {
      if (val === "" || val === undefined || val === null) return fallback;
      const num = Number(val);
      return isNaN(num) ? fallback : num;
    };

    const cleanInteger = (val: any, fallback: number | null): number | null => {
      if (val === "" || val === undefined || val === null) return fallback;
      const num = parseInt(val, 10);
      return isNaN(num) ? fallback : num;
    };

    const perBranchPricePkr = cleanNumber(body.perBranchPricePkr, 0);
    const perDevicePricePkr = cleanNumber(body.perDevicePricePkr, 0);
    const maxBranches = cleanInteger(body.maxBranches, null);
    const maxDevicesPerBranch = cleanInteger(body.maxDevicesPerBranch, null);

    const row = await db.execute(sql`
      INSERT INTO subscription_plans (
        code, display_name, description, base_price_pkr, per_branch_price_pkr,
        per_device_price_pkr, max_branches, max_devices_per_branch,
        default_billing_cycle, is_active, is_public, feature_defaults
      ) VALUES (
        ${body.code}, ${body.displayName}, ${body.description || null},
        ${body.basePricePkr}, ${perBranchPricePkr}, ${perDevicePricePkr},
        ${maxBranches}, ${maxDevicesPerBranch},
        ${body.defaultBillingCycle ?? 'monthly'}, true, ${body.isPublic ?? true},
        ${JSON.stringify(body.featureDefaults ?? {})}
      )
      RETURNING *
    `);

    return reply.code(201).send(row.rows[0]);
  });

  // PATCH /api/superadmin/v1/plans/:id
  fastify.patch('/:id', async (request: FastifyRequest, reply) => {
    const { id } = request.params as any;
    const body = request.body as any;
    const db = getDb();

    await db.execute(sql`
      UPDATE subscription_plans SET
        display_name = COALESCE(${body.displayName ?? null}, display_name),
        description = COALESCE(${body.description ?? null}, description),
        base_price_pkr = COALESCE(${body.basePricePkr ?? null}, base_price_pkr),
        is_active = COALESCE(${body.isActive ?? null}, is_active),
        updated_at = now()
      WHERE id = ${id}
    `);

    return reply.send({ success: true });
  });
}
