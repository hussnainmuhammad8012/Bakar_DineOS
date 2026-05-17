const { Client } = require('pg');
const client = new Client('postgres://pos:dev@localhost:5432/pos');
client.connect().then(async () => {
  const res = await client.query(`SELECT proname FROM pg_proc WHERE proname = '_apply_tenant_rls'`);
  console.log('Functions:', res.rows);
  const mig = await client.query(`SELECT * FROM drizzle.__drizzle_migrations`);
  console.log('Migrations:', mig.rows.map(r => r.file));
}).finally(() => client.end());
