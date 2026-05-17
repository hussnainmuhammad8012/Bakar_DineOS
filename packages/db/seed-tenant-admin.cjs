const { Client } = require('pg');
const bcrypt = require('bcrypt');
const crypto = require('crypto');

async function seed() {
  const client = new Client('postgres://pos:dev@localhost:5432/pos');
  await client.connect();

  try {
    const tenantId = 'b19fee2e-5864-44ac-a80c-e94a79dea54d';
    console.log('🌱 Seeding Admin for Tenant:', tenantId);

    // 1. Seed Permissions (if not already there)
    // We'll just insert a few core ones for testing if missing
    await client.query(`
      INSERT INTO permissions (key, display_name, module, is_sensitive)
      VALUES 
        ('order:create', 'Create Order', 'orders', false),
        ('menu:view', 'View Menu', 'menu', false),
        ('inventory:view', 'View Inventory', 'inventory', false),
        ('user:manage_roles', 'Manage Roles', 'users', true)
      ON CONFLICT DO NOTHING
    `);

    // 2. Create Role for Tenant
    const roleId = crypto.randomUUID();
    await client.query(`
      INSERT INTO role_permission_sets (id, tenant_id, role_key, display_name, is_system, permission_keys)
      VALUES (
        '${roleId}', '${tenantId}', 'admin', 'Tenant Administrator', true, 
        ARRAY['order:create', 'menu:view', 'inventory:view', 'user:manage_roles']
      )
      ON CONFLICT DO NOTHING
    `);

    // 3. Create User
    const userId = crypto.randomUUID();
    const passwordHash = await bcrypt.hash('password123', 12);
    await client.query(`
      INSERT INTO users (id, tenant_id, email, full_name, password_hash, is_active)
      VALUES ('${userId}', '${tenantId}', 'admin@testrest.com', 'Restaurant Admin', '${passwordHash}', true)
      ON CONFLICT DO NOTHING
    `);

    // 4. Assign Role
    await client.query(`
      INSERT INTO user_role_assignments (tenant_id, user_id, role_key)
      VALUES ('${tenantId}', '${userId}', 'admin')
    `);

    console.log('✅ Tenant Admin Seeded');
    console.log('   Email: admin@testrest.com');
    console.log('   Password: password123');
  } catch (err) {
    console.error('❌ Error:', err);
  } finally {
    await client.end();
  }
}

seed();
