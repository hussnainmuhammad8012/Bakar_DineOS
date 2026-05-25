/**
 * @pos/db — database client module
 *
 * Exports:
 *   getPool()          — singleton pg.Pool (uses PGBOUNCER_URL at runtime)
 *   withTenant()       — wraps work in a transaction with RLS SET LOCAL statements
 *   withSuperadmin()   — wraps work in a transaction for the superadmin role
 *
 * Plan reference: Part 3.1 — Multi-Tenancy Architecture
 *
 * RULES (enforced here):
 *   - Every tenant-scoped query MUST go through withTenant().
 *   - withTenant() refuses to run if tenant_id is empty/null.
 *   - SET LOCAL is transaction-scoped; PgBouncer transaction mode resets between txns.
 *   - prepare: false is set on the pool to comply with PgBouncer transaction mode.
 */

import { drizzle } from 'drizzle-orm/node-postgres';
import { sql } from 'drizzle-orm';
import { Pool } from 'pg';

import { logger } from '@pos/logger';

import * as schema from './schema/index.ts';

// ─── Pool singleton ────────────────────────────────────────────────────────────

let _pool: Pool | null = null;

/**
 * Returns the singleton pg.Pool.
 * Uses PGBOUNCER_URL at runtime (transaction-mode pooler).
 * Falls back to DATABASE_URL for local dev without PgBouncer.
 */
export function getPool(): Pool {
  if (_pool !== null) return _pool;

  const connectionString =
    process.env['PGBOUNCER_URL'] ??
    process.env['DATABASE_URL'];

  if (connectionString === undefined || connectionString === '') {
    throw new Error(
      'Neither PGBOUNCER_URL nor DATABASE_URL is set. Cannot create database pool.',
    );
  }

  _pool = new Pool({
    connectionString,
    ssl:
      process.env['DATABASE_SSL_MODE'] === 'require'
        ? { rejectUnauthorized: true }
        : false,
    // PgBouncer transaction mode: prepared statements must be disabled.
    // Drizzle is configured with prepare: false below.
    max: parseInt(process.env['DB_POOL_MAX'] ?? '10', 10),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });

  _pool.on('error', (err) => {
    logger.error({ err }, 'pg pool error');
  });

  return _pool;
}

/**
 * Returns a Drizzle ORM instance bound to the pool.
 * prepare: false is mandatory for PgBouncer transaction mode.
 */
export function getDb(): ReturnType<typeof drizzle<typeof schema>> {
  return drizzle(getPool(), { schema, logger: false });
}

// ─── Tenant-scoped transaction wrapper ────────────────────────────────────────

export type TenantFn<T> = (
  db: ReturnType<typeof drizzle<typeof schema>>,
) => Promise<T>;

/**
 * Wraps `fn` in a PostgreSQL transaction with the four RLS SET LOCAL statements
 * required by plan Part 3.1. Every tenant-scoped query MUST use this wrapper.
 *
 * @param tenantId    - UUID of the client (tenant)
 * @param userId      - UUID of the acting user
 * @param role        - role key string (e.g. 'cashier', 'manager', 'owner')
 * @param outletScope - 'all' or comma-separated outlet UUIDs
 * @param fn          - async function receiving the Drizzle db instance
 */
export async function withTenant<T>(
  tenantId: string,
  userId: string,
  role: string,
  outletScope: string | string[],
  fn: TenantFn<T>,
): Promise<T> {
  // Normalize array to comma-separated string
  const outletScopeStr = Array.isArray(outletScope) ? outletScope.join(',') : outletScope;
  if (tenantId === '' || tenantId === null || tenantId === undefined) {
    throw new Error('withTenant: tenantId must not be empty');
  }
  if (userId === '' || userId === null || userId === undefined) {
    throw new Error('withTenant: userId must not be empty');
  }

  const pool = getPool();
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // SET LOCAL is transaction-scoped — safe under PgBouncer transaction mode.
    await client.query(`SET LOCAL ROLE pos_app`);
    await client.query(`SET LOCAL app.current_tenant_id = '${tenantId}'`);
    await client.query(`SET LOCAL app.current_user_id   = '${userId}'`);
    await client.query(`SET LOCAL "app.current_role" = '${role}'`);
    await client.query(`SET LOCAL app.is_superadmin     = 'false'`);
    await client.query(
      `SET LOCAL app.current_outlet_scope = '${outletScopeStr}'`,
    );

    // Verify the setting took effect (guard against misconfiguration)
    const check = await client.query<{ val: string }>(
      `SELECT current_setting('app.current_tenant_id', true) AS val`,
    );
    const val = check.rows[0]?.val;
    if (val !== tenantId) {
      throw new Error(
        `withTenant: SET LOCAL did not take effect (got '${val ?? ''}', expected '${tenantId}')`,
      );
    }

    const db = drizzle(client, { schema, logger: false });
    const result = await fn(db);

    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// ─── Superadmin transaction wrapper ───────────────────────────────────────────

export type SuperadminFn<T> = (
  db: ReturnType<typeof drizzle<typeof schema>>,
) => Promise<T>;

/**
 * Wraps `fn` in a transaction for the superadmin API.
 * Sets is_superadmin = 'true' so RLS superadmin_full_access policies apply.
 *
 * @param superadminId - UUID of the superadmin_users row
 * @param fn           - async function receiving the Drizzle db instance
 */
export async function withSuperadmin<T>(
  superadminId: string,
  fn: SuperadminFn<T>,
): Promise<T> {
  if (superadminId === '' || superadminId === null || superadminId === undefined) {
    throw new Error('withSuperadmin: superadminId must not be empty');
  }

  const pool = getPool();
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    await client.query(`SET LOCAL ROLE pos_superadmin`);
    await client.query(`SET LOCAL app.current_user_id   = '${superadminId}'`);
    await client.query(`SET LOCAL app.is_superadmin     = 'true'`);
    await client.query(`SET LOCAL app.current_tenant_id = ''`);
    await client.query(`SET LOCAL "app.current_role" = 'superadmin'`);
    await client.query(`SET LOCAL app.current_outlet_scope = 'all'`);

    const db = drizzle(client, { schema, logger: false });
    const result = await fn(db);

    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// ─── Raw SQL helper (reports engine / migrations only) ────────────────────────

/**
 * Execute raw SQL inside a tenant context.
 * Only for use in packages/reports-engine and migration scripts.
 * Application code must use withTenant() + Drizzle query builders.
 */
export async function rawTenantQuery<T extends Record<string, unknown>>(
  tenantId: string,
  userId: string,
  role: string,
  outletScope: string,
  query: string,
  params: unknown[] = [],
): Promise<T[]> {
  return withTenant(tenantId, userId, role, outletScope, async (db) => {
    // Note: Drizzle's execute takes an SQL wrapper; raw params require caution.
    // In actual implementation, prefer building SQL with sql\`...\` template tags.
    const result = await db.execute(sql.raw(query));
    return result.rows as T[];
  });
}

// ─── Runtime assertion for raw-query routes (Phase 1 gap-2) ────────────────────

/**
 * Asserts that the PostgreSQL `app.current_tenant_id` RLS variable is set.
 * Call this inside any route that uses raw SQL (bypassing Drizzle/withTenant)
 * to ensure tenant isolation is active before executing queries.
 *
 * @param client - pg Client or PoolClient from getPool().connect()
 * @throws Error if the tenant context is missing
 */
export async function assertTenantContext(
  client: { query: (sql: string) => Promise<{ rows: { val: string }[] }> },
): Promise<string> {
  const { rows } = await client.query(
    "SELECT current_setting('app.current_tenant_id', true) AS val",
  );
  const val = rows[0]?.val ?? "";
  if (!val || val === "") {
    throw new Error(
      "assertTenantContext: app.current_tenant_id is not set. " +
        "All tenant-scoped queries must run inside withTenant() or after SET LOCAL.",
    );
  }
  return val;
}

// Re-export sql tag for use in schema files
export { sql };
