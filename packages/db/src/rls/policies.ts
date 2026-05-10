/**
 * Tenant-scoped tables that use immutable audit RLS (SELECT + INSERT only),
 * not the standard five CRUD policies. See migration `0005_phase1_audit_tenant_security.sql`.
 */
export const TENANT_IMMUTABLE_AUDIT_TABLES = ["audit_logs"] as const;

/** Whether `generateRlsPolicies()` / standard five-policy coverage applies. */
export function expectsStandardTenantRls(tableName: string): boolean {
  return !(TENANT_IMMUTABLE_AUDIT_TABLES as readonly string[]).includes(
    tableName,
  );
}

/**
 * RLS policy generator — plan Part 3.1
 *
 * Produces the 5 standard policies for any tenant-scoped table:
 *   1. tenant_isolation_select   (pos_app)
 *   2. tenant_isolation_insert   (pos_app)
 *   3. tenant_isolation_update   (pos_app)
 *   4. tenant_isolation_delete   (pos_app)
 *   5. superadmin_full_access    (pos_superadmin)
 *
 * Plus an optional outlet_scope policy for outlet-bound staff roles.
 *
 * Usage:
 *   const sql = generateRlsPolicies('orders');
 *   // Paste into a hand-edited migration file.
 *
 * CI coverage check: a test in packages/db/tests/rls.test.ts queries
 * pg_policies and fails if any table with tenant_id lacks all 5 policies.
 */

export interface RlsPolicyOptions {
  /** Include the outlet_scope policy (for tables that have outlet_id). Default: true */
  includeOutletScope?: boolean;
  /** Override the app role name. Default: 'pos_app' */
  appRole?: string;
  /** Override the superadmin role name. Default: 'pos_superadmin' */
  superadminRole?: string;
}

/**
 * Generate the SQL block for all RLS policies on a tenant-scoped table.
 *
 * @param tableName - PostgreSQL table name (snake_case, plural)
 * @param options   - optional overrides
 * @returns SQL string ready to paste into a migration file
 */
export function generateRlsPolicies(
  tableName: string,
  options: RlsPolicyOptions = {},
): string {
  const appRole = options.appRole ?? 'pos_app';
  const saRole = options.superadminRole ?? 'pos_superadmin';
  const includeOutletScope = options.includeOutletScope ?? true;

  const lines: string[] = [
    `-- RLS policies for table: ${tableName}`,
    `ALTER TABLE ${tableName} ENABLE ROW LEVEL SECURITY;`,
    `ALTER TABLE ${tableName} FORCE ROW LEVEL SECURITY;`,
    '',
    `-- 1. SELECT: tenant isolation`,
    `CREATE POLICY tenant_isolation_select ON ${tableName}`,
    `  FOR SELECT TO ${appRole}`,
    `  USING (tenant_id = current_setting('app.current_tenant_id')::uuid);`,
    '',
    `-- 2. INSERT: tenant isolation`,
    `CREATE POLICY tenant_isolation_insert ON ${tableName}`,
    `  FOR INSERT TO ${appRole}`,
    `  WITH CHECK (tenant_id = current_setting('app.current_tenant_id')::uuid);`,
    '',
    `-- 3. UPDATE: tenant isolation`,
    `CREATE POLICY tenant_isolation_update ON ${tableName}`,
    `  FOR UPDATE TO ${appRole}`,
    `  USING (tenant_id = current_setting('app.current_tenant_id')::uuid)`,
    `  WITH CHECK (tenant_id = current_setting('app.current_tenant_id')::uuid);`,
    '',
    `-- 4. DELETE: tenant isolation`,
    `CREATE POLICY tenant_isolation_delete ON ${tableName}`,
    `  FOR DELETE TO ${appRole}`,
    `  USING (tenant_id = current_setting('app.current_tenant_id')::uuid);`,
    '',
    `-- 5. Superadmin full access (BYPASSRLS equivalent via policy)`,
    `CREATE POLICY superadmin_full_access ON ${tableName}`,
    `  FOR ALL TO ${saRole}`,
    `  USING (true) WITH CHECK (true);`,
  ];

  if (includeOutletScope) {
    lines.push(
      '',
      `-- 6. Outlet scope (defense-in-depth for outlet-bound staff roles)`,
      `CREATE POLICY outlet_scope ON ${tableName}`,
      `  FOR ALL TO ${appRole}`,
      `  USING (`,
      `    tenant_id = current_setting('app.current_tenant_id')::uuid`,
      `    AND (`,
      `      current_setting('app.current_outlet_scope', true) = 'all'`,
      `      OR outlet_id::text = ANY(`,
      `        string_to_array(current_setting('app.current_outlet_scope', true), ',')`,
      `      )`,
      `    )`,
      `  );`,
    );
  }

  return lines.join('\n');
}

/**
 * Generate immutable audit-log RLS (no UPDATE/DELETE policies).
 * Plan Part 3.1 — Audit log specifics.
 */
export function generateAuditLogRlsPolicies(
  tableName: string,
  options: Pick<RlsPolicyOptions, 'appRole' | 'superadminRole'> = {},
): string {
  const appRole = options.appRole ?? 'pos_app';
  const saRole = options.superadminRole ?? 'pos_superadmin';

  return [
    `-- Immutable audit RLS for: ${tableName}`,
    `ALTER TABLE ${tableName} ENABLE ROW LEVEL SECURITY;`,
    `ALTER TABLE ${tableName} FORCE ROW LEVEL SECURITY;`,
    '',
    `CREATE POLICY audit_select ON ${tableName} FOR SELECT TO ${appRole}`,
    `  USING (tenant_id = current_setting('app.current_tenant_id')::uuid);`,
    '',
    `CREATE POLICY audit_insert ON ${tableName} FOR INSERT TO ${appRole}`,
    `  WITH CHECK (tenant_id = current_setting('app.current_tenant_id')::uuid);`,
    '',
    `-- NO update/delete policies — denied by default once RLS is enabled.`,
    `REVOKE UPDATE, DELETE ON ${tableName} FROM ${appRole}, ${saRole};`,
    '',
    `CREATE POLICY superadmin_read ON ${tableName} FOR SELECT TO ${saRole}`,
    `  USING (true);`,
  ].join('\n');
}
