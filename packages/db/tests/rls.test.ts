/**
 * packages/db/tests/rls.test.ts
 *
 * B-002 — RLS coverage test
 *
 * Verifies that every table with a `tenant_id` column in the public schema:
 *   1. Has all five required RLS policies.
 *   2. Audit tables have UPDATE/DELETE revoked.
 *   3. A bare connection (no SET LOCAL app.current_tenant_id) returns 0 rows
 *      from `orders` — confirming RLS is enforced.
 *
 * Uses `pg` directly (no Drizzle) so we can inspect pg_policies and run
 * bare queries without the withTenant() wrapper.
 *
 * Skipped automatically when DATABASE_URL is not set.
 */

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import pg from "pg";
import { TENANT_IMMUTABLE_AUDIT_TABLES } from "../src/rls/policies.ts";

const { Pool, Client } = pg;

// ─── Skip-guard ────────────────────────────────────────────────────────────────

const DATABASE_URL = process.env["DATABASE_URL"];
const hasDb = typeof DATABASE_URL === "string" && DATABASE_URL.trim() !== "";

// ─── Required policies for every tenant-scoped table ─────────────────────────

const REQUIRED_POLICIES = [
  "tenant_isolation_select",
  "tenant_isolation_insert",
  "tenant_isolation_update",
  "tenant_isolation_delete",
  "superadmin_full_access",
] as const;

// Audit tables: UPDATE and DELETE must be revoked (no policies of those types).
const AUDIT_TABLES = ["audit_logs", "platform_audit_logs"] as const;

// ─── Helpers ──────────────────────────────────────────────────────────────────

type PolicyRow = {
  tablename: string;
  policyname: string;
  cmd: string;
};

type TableRow = {
  table_name: string;
};

type RevokeRow = {
  privilege_type: string;
  grantee: string;
};

// ─── Tests ────────────────────────────────────────────────────────────────────

describe.skipIf(!hasDb)("B-002 — RLS policy coverage", () => {
  let pool: InstanceType<typeof Pool>;

  // Collect data once for all assertions.
  let tenantTables: string[] = [];
  let policies: PolicyRow[] = [];

  beforeAll(async () => {
    pool = new Pool({ connectionString: DATABASE_URL });

    // 1. Discover all tables with a tenant_id column in the public schema.
    const tablesRes = await pool.query<TableRow>(`
      SELECT DISTINCT table_name
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND column_name   = 'tenant_id'
      ORDER BY table_name
    `);
    tenantTables = tablesRes.rows
      .map((r) => r.table_name)
      .filter(
        (t) =>
          !(TENANT_IMMUTABLE_AUDIT_TABLES as readonly string[]).includes(t),
      );

    // 2. Load all RLS policies from pg_policies for the public schema.
    const policiesRes = await pool.query<PolicyRow>(`
      SELECT tablename, policyname, cmd
      FROM pg_policies
      WHERE schemaname = 'public'
    `);
    policies = policiesRes.rows;
  });

  afterAll(async () => {
    await pool.end();
  });

  // ── 1. Discovery sanity check ──────────────────────────────────────────────
  it("discovers at least one tenant-scoped table", () => {
    expect(tenantTables.length).toBeGreaterThan(0);
  });

  // ── 2. Every tenant-scoped table has the five required policies ────────────
  it("every tenant-scoped table has all five required RLS policies", () => {
    const missing: string[] = [];

    for (const table of tenantTables) {
      const tablePolNames = policies
        .filter((p) => p.tablename === table)
        .map((p) => p.policyname);

      for (const required of REQUIRED_POLICIES) {
        if (!tablePolNames.includes(required)) {
          missing.push(`${table}.${required}`);
        }
      }
    }

    if (missing.length > 0) {
      // Surface all missing policies at once for easy remediation.
      expect.fail(
        `Missing RLS policies (${missing.length}):\n  ${missing.join("\n  ")}`,
      );
    }
  });

  // ── 3. Audit tables — no UPDATE or DELETE policies + REVOKE check ──────────
  it("audit_logs has immutable tenant RLS policies (audit_select, audit_insert)", () => {
    const names = policies
      .filter((p) => p.tablename === "audit_logs")
      .map((p) => p.policyname);
    for (const required of ["audit_select", "audit_insert"] as const) {
      expect(names).toContain(required);
    }
    expect(names).not.toContain("tenant_isolation_update");
    expect(names).not.toContain("tenant_isolation_delete");
  });

  it("audit tables have no UPDATE or DELETE policies (immutable)", () => {
    const violations: string[] = [];

    for (const table of AUDIT_TABLES) {
      const mutable = policies.filter(
        (p) =>
          p.tablename === table && (p.cmd === "UPDATE" || p.cmd === "DELETE"),
      );
      for (const p of mutable) {
        violations.push(`${table}: has ${p.cmd} policy '${p.policyname}'`);
      }
    }

    if (violations.length > 0) {
      expect.fail(
        `Audit tables must not have UPDATE/DELETE policies:\n  ${violations.join("\n  ")}`,
      );
    }
  });

  it("audit tables have UPDATE and DELETE revoked from pos_app", async () => {
    // Check information_schema.role_table_grants to confirm REVOKE took effect.
    // If the privilege is absent from grants, it has been revoked (or never granted).
    for (const table of AUDIT_TABLES) {
      const res = await pool.query<RevokeRow>(
        `
        SELECT privilege_type, grantee
        FROM information_schema.role_table_grants
        WHERE table_schema = 'public'
          AND table_name   = $1
          AND grantee      = 'pos_app'
          AND privilege_type IN ('UPDATE', 'DELETE')
      `,
        [table],
      );

      if (res.rows.length > 0) {
        const found = res.rows.map((r) => r.privilege_type).join(", ");
        expect.fail(
          `Audit table '${table}' still grants pos_app: ${found}. Expected REVOKE.`,
        );
      }
    }
  });

  // ── 4. Bare connection returns 0 rows from `orders` ───────────────────────
  it("a connection with no SET LOCAL app.current_tenant_id returns 0 rows from orders", async () => {
    // Open a fresh client — do NOT set app.current_tenant_id.
    // The RLS tenant_isolation_select policy USING clause evaluates
    // current_setting('app.current_tenant_id')::uuid, which will either:
    //   a) raise an error (if missing_ok = false), or
    //   b) cast '' to uuid and fail, or
    //   c) return no rows because no tenant_id matches empty string / null uuid.
    //
    // In all cases the result must be 0 rows.
    const bare = new Client({ connectionString: DATABASE_URL });
    await bare.connect();

    try {
      // Attempt a SELECT inside a transaction so any error is contained.
      await bare.query("BEGIN");
      let rowCount = 0;

      try {
        const res = await bare.query("SELECT 1 FROM orders LIMIT 1");
        rowCount = res.rowCount ?? 0;
      } catch {
        // Error from RLS (e.g. invalid input syntax for uuid) is also acceptable
        // — it means RLS is blocking access.
        rowCount = 0;
      }

      expect(rowCount).toBe(0);
    } finally {
      await bare.query("ROLLBACK").catch(() => undefined);
      await bare.end();
    }
  });
});
