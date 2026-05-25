/**
 * Migration runner — uses DATABASE_DIRECT_URL (non-pooled).
 * Called by `pnpm --filter=@pos/db migrate`.
 */
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { getMigrationDatabaseUrl } from './load-env.ts';

const directUrl = getMigrationDatabaseUrl();

const pool = new Pool({
  connectionString: directUrl,
  ssl:
    process.env['DATABASE_SSL_MODE'] === 'require'
      ? { rejectUnauthorized: true }
      : false,
  max: 1,
});

const db = drizzle(pool, { logger: true });

console.log('Running migrations from ./migrations …');
await migrate(db, { migrationsFolder: './migrations' });
console.log('Migrations complete.');

await pool.end();
