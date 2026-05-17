const { Client } = require('pg');
const bcrypt = require('bcrypt');
const crypto = require('crypto');

async function seed() {
  const client = new Client('postgres://pos:dev@localhost:5432/pos');
  await client.connect();

  try {
    const passwordHash = await bcrypt.hash('admin', 12);
    const tenantId = 'b19fee2e-5864-44ac-a80c-e94a79dea54d';
    const userId = crypto.randomUUID();

    // Delete existing to avoid conflicts since we don't know the exact unique constraint
    await client.query(`DELETE FROM users WHERE email = 'admin@dine-os.com'`);

    await client.query(`
      INSERT INTO users (id, tenant_id, email, full_name, password_hash, is_active)
      VALUES ('${userId}', '${tenantId}', 'admin@dine-os.com', 'System Admin', '${passwordHash}', true)
    `);

    await client.query(`
      INSERT INTO user_role_assignments (tenant_id, user_id, role_key)
      VALUES ('${tenantId}', '${userId}', 'admin')
    `);

    console.log('✅ User admin@dine-os.com seeded into users table');
  } catch (err) {
    console.error('❌ Error:', err);
  } finally {
    await client.end();
  }
}

seed();
