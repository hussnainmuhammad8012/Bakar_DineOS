// Main entry point for @pos/db
export { getPool, getDb, withTenant, withSuperadmin, rawTenantQuery, sql } from './client.ts';
export * from './schema/index.ts';
export {
  generateRlsPolicies,
  TENANT_IMMUTABLE_AUDIT_TABLES,
  expectsStandardTenantRls,
} from './rls/policies.ts';
