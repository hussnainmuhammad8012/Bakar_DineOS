const { Client } = require('pg');

async function verify() {
  const client = new Client('postgres://pos:dev@localhost:5432/pos');
  await client.connect();

  try {
    const tenantId = '3af5f5fa-7e94-4d45-ac0d-3651fd325dfa';
    console.log('🔍 Verifying Tenant:', tenantId);

    const rolesRes = await client.query('SELECT role_key, display_name FROM role_permission_sets WHERE tenant_id = $1', [tenantId]);
    console.log('✅ Found Roles:', rolesRes.rows.length);
    rolesRes.rows.forEach(r => console.log(`   - ${r.display_name} (${r.role_key})`));

    const usersRes = await client.query(`
      SELECT u.full_name, u.email, ur.role_key 
      FROM users u 
      JOIN user_role_assignments ur ON u.id = ur.user_id 
      WHERE u.tenant_id = $1
    `, [tenantId]);
    console.log('✅ Found Users:', usersRes.rows.length);
    usersRes.rows.forEach(u => console.log(`   - ${u.full_name} (${u.email}) -> Role: ${u.role_key}`));

  } catch (err) {
    console.error('❌ Error:', err);
  } finally {
    await client.end();
  }
}

verify();
