/**
 * Load monorepo root .env for CLI tools (migrate, drizzle-kit, seeds).
 */
import { config } from 'dotenv';
import { existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

// packages/db/src/load-env.ts → repo root is three levels up
const pkgRoot = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(pkgRoot, '../../..');
const envPath = resolve(repoRoot, '.env');

if (existsSync(envPath)) {
  config({ path: envPath });
}

/** Direct (non-pooled) URL for migrations; falls back to DATABASE_URL. */
export function getMigrationDatabaseUrl(): string {
  const direct = process.env['DATABASE_DIRECT_URL'];
  if (direct !== undefined && direct !== '') return direct;

  const pooled = process.env['DATABASE_URL'];
  if (pooled !== undefined && pooled !== '') return pooled;

  throw new Error(
    'DATABASE_DIRECT_URL (or DATABASE_URL) must be set to run migrations.\n' +
      'Copy .env.example to .env at the repo root, then set e.g.:\n' +
      '  DATABASE_DIRECT_URL=postgres://pos:dev@localhost:5432/pos\n' +
      '(matches docker-compose.dev.yml)',
  );
}
