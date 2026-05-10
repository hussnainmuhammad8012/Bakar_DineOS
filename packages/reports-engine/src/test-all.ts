import { ReportRegistry } from './index.ts';
import { type TenantContext } from './types.ts';
import { Client } from 'pg';
import * as dotenv from 'dotenv';

dotenv.config({ path: '../../apps/api/.env' }); // Adjust path to find .env

const DATABASE_URL = process.env.DATABASE_URL || "postgres://pos:dev@127.0.0.1:5432/pos";

async function testAll() {
  console.log('--- STARTING GLOBAL REPORT TEST ---');
  
  const client = new Client({ connectionString: DATABASE_URL });
  await client.connect();

  const { rows: tenants } = await client.query('SELECT id FROM clients LIMIT 1');
  if (tenants.length === 0) {
    console.log('No tenants found.');
    process.exit(1);
  }
  const tenantId = tenants[0].id;
  const { rows: outletRows } = await client.query('SELECT id FROM outlets WHERE tenant_id = $1', [tenantId]);
  const outletScope = outletRows.map(r => r.id);

  const ctx: TenantContext = {
    tenant_id: tenantId,
    user_id: '00000000-0000-0000-0000-000000000000',
    pool: client as any,
    timezone: 'Asia/Karachi',
    outlet_scope: outletScope,
  };

  const filters = {
    from: '2026-04-01',
    to: '2026-05-31',
    outlet_ids: outletScope,
  };

  const results: any[] = [];
  const reports = Object.values(ReportRegistry);

  for (const report of reports) {
    process.stdout.write(`Testing [${report.key}] ... `);
    try {
      await report.build(filters as any, ctx);
      console.log('✅ PASS');
      results.push({ key: report.key, status: 'PASS' });
    } catch (err: any) {
      console.log(`❌ FAIL: ${err.message}`);
      results.push({ key: report.key, status: 'FAIL', error: err.message });
    }
  }

  console.log('\n--- TEST SUMMARY ---');
  console.table(results);
  
  const failed = results.filter(r => r.status === 'FAIL');
  if (failed.length > 0) {
    console.log(`Total Failures: ${failed.length}`);
  } else {
    console.log('ALL REPORTS PASSED!');
  }

  await client.end();
  process.exit(0);
}

testAll();
