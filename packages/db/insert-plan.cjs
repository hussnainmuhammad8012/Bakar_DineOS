const { Client } = require('pg');
const client = new Client('postgres://pos:dev@localhost:5432/pos');
client.connect().then(async () => {
  const res = await client.query('SELECT * FROM subscription_plans');
  console.log('Existing plans:', res.rows);
  if (res.rows.length === 0) {
    await client.query(`
      INSERT INTO subscription_plans (
        id, code, display_name, base_price_pkr, per_branch_price_pkr, 
        per_device_price_pkr, max_branches, max_devices_per_branch
      ) VALUES (
        'c15c0e1f-80b6-4b9e-9566-f0f8a1a1c9d2', 'BASIC', 'Basic Plan', 
        5000, 0, 0, 1, 2
      )
    `);
    console.log('✅ Inserted Basic Plan');
  }
}).catch(e => console.error(e)).finally(() => client.end());
