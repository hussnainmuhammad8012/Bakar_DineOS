const crypto = require('crypto');
const bcrypt = require('bcrypt');
const { Client } = require('pg');

async function provision() {
  const superadminUrl = 'http://localhost:4001/api/superadmin/v1';
  const pgClient = new Client('postgres://pos:dev@localhost:5432/pos');

  try {
    console.log('🚀 Provisioning Live Test Restaurant...');

    // 1. Login to Superadmin
    const saLoginRes = await fetch(`${superadminUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@dine-os.com', password: 'admin' })
    });
    const saData = await saLoginRes.json();
    if (!saLoginRes.ok) throw new Error('Superadmin login failed: ' + JSON.stringify(saData));
    const saToken = saData.access_token;
    console.log('✅ Superadmin Logged In');

    // 2. Create Client
    const clientRes = await fetch(`${superadminUrl}/clients`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${saToken}` 
      },
      body: JSON.stringify({
        legalName: 'Live Test Restaurant',
        contactEmail: 'owner@livetest.com',
        contactPhone: '03001112233',
        subscriptionPlanId: 'c15c0e1f-80b6-4b9e-9566-f0f8a1a1c9d2',
        architecture: 'A'
      })
    });
    const clientData = await clientRes.json();
    if (!clientRes.ok) throw new Error('Client creation failed: ' + JSON.stringify(clientData));
    const tenantId = clientData.tenantId;
    console.log('✅ Client Created:', tenantId);

    // 3. Connect to DB
    await pgClient.connect();

    // 4. Seed Owner User
    const ownerId = crypto.randomUUID();
    const passwordHash = await bcrypt.hash('password123', 12);
    await pgClient.query(`
      INSERT INTO users (id, tenant_id, full_name, email, password_hash, is_active)
      VALUES ($1, $2, $3, $4, $5, $6)
    `, [ownerId, tenantId, 'Live Test Owner', 'owner@livetest.com', passwordHash, true]);

    await pgClient.query(`
      INSERT INTO user_role_assignments (id, tenant_id, user_id, role_key)
      VALUES ($1, $2, $3, $4)
    `, [crypto.randomUUID(), tenantId, ownerId, 'admin']);
    console.log('✅ Owner User Seeded');

    // 5. Create Roles
    const roles = [
      {
        key: 'branch_manager',
        name: 'Branch Manager',
        perms: ['order:create', 'order:view', 'order:update', 'order:void', 'order:refund', 'order:discount', 'menu:view', 'menu:availability_toggle', 'inventory:view', 'inventory:adjust', 'user:create', 'user:edit', 'reports:view:sales']
      },
      {
        key: 'cashier',
        name: 'Cashier',
        perms: ['order:create', 'order:view', 'order:hold', 'payment:collect', 'cash:drawer_open', 'cash:drawer_close', 'order:print_receipt']
      },
      {
        key: 'waiter',
        name: 'Waiter',
        perms: ['order:create', 'order:view', 'order:transfer_table', 'order:print_kitchen', 'kitchen:view_tickets']
      },
      {
        key: 'kitchen_staff',
        name: 'Kitchen Staff',
        perms: ['kitchen:view_tickets', 'kitchen:bump', 'menu:availability_toggle']
      },
      {
        key: 'rider',
        name: 'Rider',
        perms: ['delivery:dispatch', 'order:view']
      },
      {
        key: 'inventory_staff',
        name: 'Inventory Staff',
        perms: ['inventory:view', 'inventory:adjust', 'inventory:receive', 'inventory:waste_log']
      },
      {
        key: 'accountant',
        name: 'Accountant',
        perms: ['reports:view:sales', 'reports:view:financial', 'reports:export', 'cash:petty_cash']
      },
      {
        key: 'auditor',
        name: 'Auditor',
        perms: ['reports:view:sales', 'reports:view:financial', 'reports:view:inventory', 'reports:view:staff', 'compliance:view', 'compliance:audit_export']
      }
    ];

    for (const role of roles) {
      await pgClient.query(`
        INSERT INTO role_permission_sets (id, tenant_id, role_key, display_name, permission_keys, is_enabled)
        VALUES ($1, $2, $3, $4, $5::text[], $6)
      `, [crypto.randomUUID(), tenantId, role.key, role.name, role.perms, true]);
    }
    console.log('✅ Roles Seeded');

    console.log('\n🎉 ALL DONE!');
    console.log('Login at http://localhost:3000/');
    console.log('Email: owner@livetest.com');
    console.log('Password: password123');

  } catch (err) {
    console.error('❌ Error:', err);
    process.exit(1);
  } finally {
    await pgClient.end();
  }
}

provision();
