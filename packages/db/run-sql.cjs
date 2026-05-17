const { Client } = require('pg');
const client = new Client('postgres://pos:dev@localhost:5432/pos');
client.connect().then(async () => {
  await client.query(`ALTER TYPE order_status ADD VALUE IF NOT EXISTS 'conflict'`);
  await client.query(`ALTER TYPE order_type ADD VALUE IF NOT EXISTS 'aggregator'`);
  console.log('Altered enums');
}).catch(e => console.error(e)).finally(() => client.end());
