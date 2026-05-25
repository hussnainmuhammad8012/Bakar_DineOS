const { Client } = require('pg');
const connectionString = process.env.DATABASE_URL || 'postgres://pos_app:dev@localhost:5432/pos';
(async () => {
  const client = new Client({ connectionString });
  await client.connect();
  const res = await client.query(`SELECT id, email, is_active, is_blocked, password_hash, role_keys FROM users WHERE email = $1`, ['owner@example.com']);
  console.log('Result:', res.rows);
  await client.end();
})();
