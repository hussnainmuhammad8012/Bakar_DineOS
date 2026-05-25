const { Client } = require('pg');
const client = new Client('postgres://pos:dev@localhost:5432/pos');
client.connect().then(async () => {
  const columns = await client.query(`
    SELECT column_name, data_type
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'theme_configs'
  `);
  console.log('Columns of theme_configs:', columns.rows);
}).finally(() => client.end());
