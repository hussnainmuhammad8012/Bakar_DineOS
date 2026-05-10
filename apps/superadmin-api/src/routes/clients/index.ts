import type { FastifyInstance, FastifyRequest } from 'fastify';
import { getDb, sql } from '@pos/db/client';

export default async function clientsRoutesV2(fastify: FastifyInstance) {
  // GET /api/superadmin/v1/clients — list with pagination + filters
  fastify.get('/', async (request: FastifyRequest, reply) => {
    const { status, search, page = '1', limit = '20' } = request.query as any;
    const db = getDb();
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const whereConditions = [];
    if (status && status !== 'all') whereConditions.push(sql`c.status = ${status}`);
    if (search) whereConditions.push(sql`(c.legal_name ILIKE ${`%${search}%`} OR c.primary_contact_email ILIKE ${`%${search}%`})`);
    
    const where = whereConditions.length 
      ? sql`WHERE ${sql.join(whereConditions, sql` AND `)}` 
      : sql``;

    const [clientRows, countRow] = await Promise.all([
      db.execute(sql`
        SELECT
          c.id, c.legal_name, c.display_name, c.primary_contact_name,
          c.primary_contact_phone, c.primary_contact_email, c.billing_email,
          c.ownership_arch, c.subscription_status, c.status, c.province,
          c.default_timezone, c.is_demo, c.created_at, c.updated_at,
          sp.display_name AS plan_name, sp.code AS plan_code,
          (SELECT COUNT(*) FROM outlets o WHERE o.tenant_id = c.id) AS outlet_count,
          (SELECT COUNT(*) FROM devices d WHERE d.tenant_id = c.id AND d.is_active = true) AS active_devices
        FROM clients c
        LEFT JOIN subscription_plans sp ON sp.id = c.subscription_plan_id
        ${where}
        ORDER BY c.created_at DESC
        LIMIT ${parseInt(limit)} OFFSET ${offset}
      `),
      db.execute(sql`SELECT COUNT(*) FROM clients c ${where}`),
    ]);

    return reply.send({
      data: clientRows.rows,
      total: Number((countRow.rows[0] as any)?.count ?? 0),
      page: parseInt(page),
      limit: parseInt(limit),
    });
  });

  // GET /api/superadmin/v1/clients/:id — single client detail
  fastify.get('/:id', async (request: FastifyRequest, reply) => {
    const { id } = request.params as any;
    const db = getDb();

    const [clientRow, outletsRow, devicesRow, invoicesRow, auditRow] = await Promise.all([
      db.execute(sql`
        SELECT c.*, sp.display_name AS plan_name, sp.code AS plan_code, sp.base_price_pkr
        FROM clients c
        LEFT JOIN subscription_plans sp ON sp.id = c.subscription_plan_id
        WHERE c.id = ${id}
        LIMIT 1
      `),
      db.execute(sql`
        SELECT o.*, b.name AS brand_name,
          (SELECT COUNT(*) FROM devices d WHERE d.outlet_id = o.id AND d.is_active = true) AS device_count
        FROM outlets o
        LEFT JOIN brands b ON b.id = o.brand_id
        WHERE o.tenant_id = ${id}
        ORDER BY o.created_at DESC
      `),
      db.execute(sql`
        SELECT d.*, o.name AS outlet_name
        FROM devices d
        LEFT JOIN outlets o ON o.id = d.outlet_id
        WHERE d.tenant_id = ${id}
        ORDER BY d.registered_at DESC
        LIMIT 20
      `),
      db.execute(sql`
        SELECT * FROM platform_invoices
        WHERE client_id = ${id}
        ORDER BY created_at DESC
        LIMIT 10
      `),
      db.execute(sql`
        SELECT * FROM platform_audit_logs
        WHERE client_id = ${id}
        ORDER BY occurred_at DESC
        LIMIT 20
      `),
    ]);

    const client = clientRow.rows[0];
    if (!client) return reply.code(404).send({ error: 'Client not found' });

    return reply.send({
      client,
      outlets: outletsRow.rows,
      devices: devicesRow.rows,
      invoices: invoicesRow.rows,
      auditLogs: auditRow.rows,
    });
  });

  // POST /api/superadmin/v1/clients — provision a new client
  fastify.post('/', async (request: FastifyRequest, reply) => {
    const {
      legalName,
      displayName,
      brandName,
      contactEmail,
      contactPhone,
      ntn,
      province,
      architecture,      // 'A', 'B', or 'C'
      subscriptionPlanId,
    } = request.body as any;

    if (!legalName || !contactEmail || !subscriptionPlanId) {
      return reply.code(400).send({
        error: 'validation_error',
        message: 'legalName, contactEmail, and subscriptionPlanId are required.',
      });
    }

    // Map single-letter shorthand sent by the frontend → full DB enum value
    const ARCH_MAP: Record<string, string> = {
      A: 'A_single_owner',
      B: 'B_partnership',
      C: 'C_franchise',
      // Also accept full values in case the caller sends them directly
      A_single_owner: 'A_single_owner',
      B_partnership:  'B_partnership',
      C_franchise:    'C_franchise',
    };
    const ownershipArch = ARCH_MAP[architecture ?? 'A'];
    if (!ownershipArch) {
      return reply.code(400).send({
        error: 'validation_error',
        message: `Invalid architecture value "${architecture}". Must be one of: A, B, C.`,
      });
    }

    const db = getDb();

    // 1. Create the client row
    const clientResult = await db.execute(sql`
      INSERT INTO clients (
        legal_name, display_name, primary_contact_name, primary_contact_email,
        primary_contact_phone, billing_email, ntn, ownership_arch,
        subscription_plan_id, status, subscription_status, is_demo,
        created_at, updated_at
      ) VALUES (
        ${legalName},
        ${legalName},
        ${legalName},
        ${contactEmail},
        ${contactPhone || ''},
        ${contactEmail},
        ${ntn ?? null},
        ${ownershipArch},
        ${subscriptionPlanId},
        'onboarding',
        'trial',
        false,
        now(),
        now()
      )
      RETURNING id
    `);

    const tenantId = (clientResult.rows[0] as any)?.id;
    if (!tenantId) {
      return reply.code(500).send({ error: 'server_error', message: 'Failed to create client.' });
    }

    // 2. Create a default brand for this tenant
    const brandSlug = (brandName || legalName).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const brandResult = await db.execute(sql`
      INSERT INTO brands (tenant_id, name, slug, is_active, created_at, updated_at)
      VALUES (${tenantId}, ${brandName || legalName}, ${brandSlug}, true, now(), now())
      RETURNING id
    `);
    const brandId = (brandResult.rows[0] as any)?.id;

    // 3. Provision a default outlet
    const outletCode = 'MAIN-001';
    await db.execute(sql`
      INSERT INTO outlets (
        tenant_id, brand_id, name, code, address_line1, city, province,
        status, created_at, updated_at
      ) VALUES (
        ${tenantId}, ${brandId}, 'Main Outlet', ${outletCode},
        'TBD', 'TBD', ${province || 'punjab'},
        'active', now(), now()
      )
    `);

    // 4. Generate a license key
    const licenseKey = `LK-${tenantId.toString().substring(0, 8).toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;

    // Get the outlet we just created
    const outletResult = await db.execute(sql`
      SELECT id FROM outlets WHERE tenant_id = ${tenantId} LIMIT 1
    `);
    const outletId = (outletResult.rows[0] as any)?.id;

    await db.execute(sql`
      INSERT INTO license_keys (tenant_id, outlet_id, key_value, key_signature, status, issued_at, expires_at)
      VALUES (
        ${tenantId},
        ${outletId},
        ${licenseKey},
        ${'sig-' + licenseKey},
        'issued',
        now(),
        now() + INTERVAL '30 days'
      )
    `);

    // 5. Audit log
    await db.execute(sql`
      INSERT INTO platform_audit_logs (actor_type, actor_id, client_id, module, action, metadata)
      VALUES (
        'superadmin',
        ${(request as any).authUser?.id ?? null},
        ${tenantId},
        'clients',
        'client_created',
        ${JSON.stringify({ description: `New client "${legalName}" provisioned (arch: ${ownershipArch}).`, brandName: brandName || legalName })}
      )
    `);

    return reply.code(201).send({ tenantId });
  });

  // PATCH /api/superadmin/v1/clients/:id/status — suspend / activate / cancel
  fastify.patch('/:id/status', async (request: FastifyRequest, reply) => {
    const { id } = request.params as any;
    const { status, reason } = request.body as any;
    const db = getDb();

    const valid = ['active', 'suspended', 'cancelled', 'onboarding'];
    if (!valid.includes(status)) return reply.code(400).send({ error: 'Invalid status' });

    await db.execute(sql`
      UPDATE clients SET status = ${status}, suspended_reason = ${reason ?? null}, updated_at = now()
      WHERE id = ${id}
    `);

    await db.execute(sql`
      INSERT INTO platform_audit_logs (actor_type, client_id, module, action, description)
      VALUES ('superadmin', ${id}, 'clients', 'status_change', ${`Status changed to ${status}. Reason: ${reason ?? 'none'}`})
    `);

    return reply.send({ success: true });
  });

  // GET /api/superadmin/v1/clients/:id/flags
  fastify.get('/:id/flags', async (request: FastifyRequest, reply) => {
    const { id } = request.params as any;
    const db = getDb();

    const rows = await db.execute(sql`
      SELECT cfo.feature_key, cfo.is_enabled, cfo.reason, cfo.set_at,
             ff.display_name, ff.description, ff.category
      FROM client_feature_overrides cfo
      JOIN feature_flags ff ON ff.key = cfo.feature_key
      WHERE cfo.client_id = ${id}
    `);

    return reply.send({ overrides: rows.rows });
  });

  // PATCH /api/superadmin/v1/clients/:id/flags
  fastify.patch('/:id/flags', async (request: FastifyRequest, reply) => {
    const { id } = request.params as any;
    const { flag, is_enabled, reason } = request.body as any;
    const db = getDb();

    await db.execute(sql`
      INSERT INTO client_feature_overrides (client_id, feature_key, is_enabled, reason, set_at)
      VALUES (${id}, ${flag}, ${is_enabled}, ${reason ?? null}, now())
      ON CONFLICT (client_id, feature_key)
      DO UPDATE SET is_enabled = ${is_enabled}, reason = ${reason ?? null}, set_at = now()
    `);

    await db.execute(sql`
      INSERT INTO platform_audit_logs (actor_type, client_id, module, action, description)
      VALUES ('superadmin', ${id}, 'feature_flags', ${is_enabled ? 'flag_enabled' : 'flag_disabled'}, ${`Flag ${flag} set to ${is_enabled}`})
    `);

    return reply.send({ success: true });
  });

  // GET /api/superadmin/v1/clients/:id/theme
  fastify.get('/:id/theme', async (request: FastifyRequest, reply) => {
    const { id } = request.params as any;
    const db = getDb();

    const row = await db.execute(sql`
      SELECT * FROM theme_configs
      WHERE tenant_id = ${id} AND scope = 'tenant'
      LIMIT 1
    `);

    return reply.send({ theme: row.rows[0] || null });
  });

  // PATCH /api/superadmin/v1/clients/:id/theme
  fastify.patch('/:id/theme', async (request: FastifyRequest, reply) => {
    const { id } = request.params as any;
    const { lightTokens, darkTokens, defaultMode, logoUrl } = request.body as any;
    const db = getDb();

    await db.execute(sql`
      INSERT INTO theme_configs (tenant_id, scope, light_tokens, dark_tokens, default_mode, logo_url, updated_at)
      VALUES (${id}, 'tenant', ${JSON.stringify(lightTokens)}, ${JSON.stringify(darkTokens)}, ${defaultMode}, ${logoUrl ?? null}, now())
      ON CONFLICT (tenant_id) WHERE scope = 'tenant'
      DO UPDATE SET 
        light_tokens = ${JSON.stringify(lightTokens)},
        dark_tokens = ${JSON.stringify(darkTokens)},
        default_mode = ${defaultMode},
        logo_url = ${logoUrl ?? null},
        updated_at = now()
    `);

    return reply.send({ success: true });
  });

  // PATCH /api/superadmin/v1/clients/:id/subscription
  fastify.patch('/:id/subscription', async (request: FastifyRequest, reply) => {
    const { id } = request.params as any;
    const { customPricingPkr, maxBranchesOverride, status, subscriptionStatus } = request.body as any;
    const db = getDb();

    await db.execute(sql`
      UPDATE clients 
      SET 
        custom_pricing_pkr = ${customPricingPkr ?? sql`custom_pricing_pkr`},
        max_branches_override = ${maxBranchesOverride ?? sql`max_branches_override`},
        status = ${status ?? sql`status`},
        subscription_status = ${subscriptionStatus ?? sql`subscription_status`},
        updated_at = now()
      WHERE id = ${id}
    `);

    return reply.send({ success: true });
  });
}

