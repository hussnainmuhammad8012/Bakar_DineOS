# DineOS Web and Platform Acceptance Test Register

**Target branch:** `portfolio/web-only-completion`  
**Scope:** Business dashboard, API, PostgreSQL, Redis/worker, and separate Super Admin portal/API.  
**Rule:** Existing development/business records are read-only during acceptance. All create/update/delete, stock, payment, cancellation, and tenant-isolation tests must use an isolated test database and synthetic test tenants.

## Result rules

- **PASS:** browser response, API response, and persisted database state all match the expected result.
- **FAIL:** any layer contradicts the expected result, a security boundary is bypassed, or data is corrupted.
- **BLOCKED:** prerequisites or a required workflow are absent. A blocked feature is not a pass.
- Every executed case must record environment, build/commit, starting state, steps, expected result, actual result, evidence, and final status.

## Environment gates

| ID | Gate | Acceptance condition | Initial status |
|---|---|---|---|
| ENV-001 | Isolated database | Dedicated test database; never point destructive tests at the existing `pos` database | BLOCKED |
| ENV-002 | Migrations | All migrations apply from an empty database and are repeatable according to migration policy | NOT RUN |
| ENV-003 | Synthetic tenants | Tenant A and Tenant B with separate outlets and users | NOT RUN |
| ENV-004 | Browser runner | Playwright Chromium can reach Business Portal and Super Admin Portal | PASS: 4/4 smoke tests on local environment, commit 09837a8 (2026-12-03) |
| ENV-005 | Secrets | Required secrets exist in local environment; none are committed or pasted into chat | BLOCKED |
| ENV-006 | Test accounts | Dedicated owner, manager, cashier, storekeeper, accountant, auditor and platform-admin identities | BLOCKED |

## Authentication and authorization

| ID | Scenario | Expected result |
|---|---|---|
| AUTH-001 | Valid dashboard login | Access granted only to active account with assigned role |
| AUTH-002 | Invalid email/password | Generic 401; no token or session created |
| AUTH-003 | Disabled/blocked account | Login denied |
| AUTH-004 | Refresh rotation | First refresh succeeds; replay of same refresh token is rejected |
| AUTH-005 | Logout | Access and refresh credentials are revoked; subsequent use is rejected |
| AUTH-006 | Expired access with valid refresh cookie | Server-side refresh succeeds without exposing tokens to browser JavaScript |
| AUTH-007 | Expired/invalid refresh | Session cleared and user returned to login |
| AUTH-008 | Refresh service unavailable | 503 behavior; valid session is not falsely treated as invalid |
| AUTH-009 | Role permission matrix | UI visibility and API authorization agree |
| AUTH-010 | Missing outlet assignment | User receives no outlet access, not tenant-wide access |
| AUTH-011 | Cross-outlet access | User cannot read or mutate another unauthorized outlet's records |
| AUTH-012 | Unclassified dashboard API route | Default deny |
| AUTH-013 | POS token against dashboard API | Rejected |
| AUTH-014 | Refresh token against access-only route | Rejected |

## Tenant and organization isolation

| ID | Scenario | Expected result |
|---|---|---|
| TEN-001 | Tenant A reads its records | Only Tenant A records returned |
| TEN-002 | Tenant A requests Tenant B record ID | Not found/denied; no data leakage |
| TEN-003 | Spoof tenant header/body | Authenticated tenant context remains authoritative |
| TEN-004 | Cross-tenant brand/menu lookup | No cross-tenant results |
| TEN-005 | Cross-tenant order/receipt lookup | No cross-tenant results |
| TEN-006 | Tenant deactivation | Access follows documented suspension policy |
| TEN-007 | User role removal during session | Refresh rechecks current roles and denies stale access |

## Brands, menu and recipes

| ID | Scenario | Expected result |
|---|---|---|
| BRD-001 | List brands | Only active brands in current tenant are returned |
| BRD-002 | Create brand | Valid brand persisted once and visible after reload |
| BRD-003 | Duplicate slug | Conflict/validation response; no duplicate record |
| BRD-004 | Invalid/blank brand name or slug | Validation error; no database mutation |
| BRD-005 | Update/deactivate brand | Correct tenant-scoped row changes; deactivated brand hidden from active list |
| MENU-001 | Create/update category and item | Changes persist and render after reload |
| MENU-002 | Item availability toggle | API and UI state agree |
| MENU-003 | Price update | New orders use new price; historical order lines retain captured price |
| MENU-004 | Invalid price/quantity | Validation rejects invalid values |
| MENU-005 | Menu variant/modifier | Valid selection affects order price correctly |
| REC-001 | Recipe ingredient mapping | Ingredient quantities and units persist correctly |
| REC-002 | Missing/insufficient ingredient | Order/production behavior follows configured stock policy |

## Inventory and costing

| ID | Scenario | Expected result |
|---|---|---|
| INV-001 | Receive stock | Quantity, cost and movement history reconcile |
| INV-002 | Weighted average cost | 100 kg @ Rs 500 + 50 kg @ Rs 600 = 150 kg at Rs 533.333…/kg, subject to configured rounding |
| INV-003 | Consume recipe stock | Each ingredient movement matches recipe quantity × sold quantity |
| INV-004 | Manual adjustment | Reason, actor, quantity delta and audit record persist |
| INV-005 | Transfer between outlets | Source decreases and destination increases exactly once |
| INV-006 | Waste/spoilage | Stock decreases with reason and audit history |
| INV-007 | Negative stock boundary | Configured policy is enforced consistently in UI and API |
| INV-008 | Duplicate receiving request | Idempotency prevents duplicate stock addition |
| INV-009 | Concurrent stock mutation | No lost update or impossible negative balance |
| INV-010 | Tenant/outlet isolation | Inventory cannot be read or mutated outside assigned scope |

## Orders, payments and receipts

| ID | Scenario | Expected result |
|---|---|---|
| ORD-001 | Create order with one item | Correct order, line item, price snapshot and state |
| ORD-002 | Multiple items/quantities | Subtotal equals sum of captured line totals |
| ORD-003 | Discount and tax | Totals match configured calculation rules and rounding |
| ORD-004 | Duplicate submit/double click | One logical order/payment only |
| ORD-005 | Refresh during submission | No duplicate order |
| ORD-006 | Invalid/empty order | Rejected without partial records |
| ORD-007 | Unauthorized discount | API rejects even if UI is bypassed |
| ORD-008 | Order completion stock deduction | Inventory movements reconcile with recipe rules |
| PAY-001 | Successful payment | Payment and order state transition persist atomically |
| PAY-002 | Failed payment | No false paid status |
| PAY-003 | Payment retry | Idempotent; no duplicate charge record |
| RCP-001 | Receipt view/reprint | Correct order, totals, outlet and audit entry |
| RCP-002 | Cross-outlet receipt | Denied unless actor has authorized scope |
| RCP-003 | Historical receipt after menu price change | Original captured prices remain unchanged |
| VOID-001 | Self-approval attempt | Rejected |
| VOID-002 | Independent approval | Must require a distinct authorized approver and valid approval proof |
| VOID-003 | Approval replay | Rejected atomically; order is not voided twice |

## Finance, close-of-day and reports

| ID | Scenario | Expected result |
|---|---|---|
| FIN-001 | Record expense | Correct outlet, category, amount, actor and audit record |
| FIN-002 | Payment method totals | Reconcile with successful payment records |
| FIN-003 | Cash reconciliation | Opening + cash sales - cash refunds/expenses = expected closing cash |
| FIN-004 | Close business day | Closing totals reconcile with orders, payments and expenses |
| FIN-005 | Reopen/correct closed day | Only permitted role and explicit audit trail |
| REP-001 | Date-filtered report | Inclusive/exclusive date boundaries are correct |
| REP-002 | CSV export | Escaping, UTF-8, BOM and formula-injection protection work |
| REP-003 | Report role scope | Results respect role, tenant and outlet permissions |

## Super Admin security and platform operations

| ID | Scenario | Expected result |
|---|---|---|
| SA-001 | Super Admin login | Valid platform-admin identity required |
| SA-002 | MFA challenge | Token is issued only after a real successful MFA verification |
| SA-003 | Dashboard/POS token used on Super Admin API | Rejected |
| SA-004 | Missing/invalid Super Admin token | 401 |
| SA-005 | IP allowlist configured | Requests outside allowlist denied |
| SA-006 | Platform tenant list | Only intended platform-wide data is returned |
| SA-007 | Cross-tenant action | Explicit authorization and audit event required |
| SA-008 | Privileged action audit | Actor, target, action and outcome recorded |
| SA-009 | Browser session storage | Bearer credentials are not exposed in localStorage/sessionStorage |
| SA-010 | Default credentials | No shipped/default master credentials or prefilled secret values |

## Worker, Redis and resilience

| ID | Scenario | Expected result |
|---|---|---|
| WRK-001 | Queue job success | Job completes and persisted outcome matches |
| WRK-002 | Transient job failure | Retry policy runs without duplicate side effects |
| WRK-003 | Permanent job failure | Job reaches failed/dead-letter state and is observable |
| WRK-004 | Redis interruption | API/worker fails safely and recovers without corrupting state |
| WRK-005 | Duplicate job delivery | Idempotency prevents duplicate business effects |
| WRK-006 | Audit partition extender | Does not attempt partition creation against a non-partitioned table |
| WRK-007 | Scheduled jobs | Timezone, schedule and tenant scope are correct |

## Execution log

### 2026-12-03 — Initial local browser smoke run

**Commit tested:** `09837a88569ed0ba6c4aead4f0bdae204b49028d`  
**Command:** `pnpm test:e2e`  
**Result:** 4 passed, 0 failed (8.3 seconds).

| Test | Result | Evidence |
|---|---|---|
| Main API health, database and Redis | PASS | Playwright terminal output |
| Business Portal login renders | PASS | Playwright terminal output |
| Business Portal client-side validation | PASS | Playwright terminal output |
| Super Admin login defaults are empty | PASS | Playwright terminal output |

This is smoke-test evidence only. It does not validate successful authentication, role authorization, MFA, session security, or business workflows.

### Repeatability check — same local environment

**Command:** `pnpm test:e2e`  
**Result:** 4 passed, 0 failed (7.9 seconds).  
**Commit pulled before run:** `1874382a582f6009ff3b762149f6280290466c73`.

The same four smoke checks passed on the second consecutive run. This confirms repeatability for these checks only; it does not increase workflow coverage.

## Current source-review findings requiring remediation or verification

These are source-review findings, not browser-test results. Rechecked against commit `09837a8` on 2026-12-03:

1. **MFA bypass:** `apps/superadmin-api/src/routes/auth/index.ts` sets `totp_verified: true` in the JWT immediately after password validation. The server trusts this claim. No login-time second-factor proof is required.
2. **MFA provisioning is incomplete:** the `superadmin_users` schema has `totp_secret` and `totp_enabled` columns, but the auth route tree contains only the login route. No enrollment/challenge flow was found in the Super Admin routes.
3. **JWT secret fallback:** the login route uses the hardcoded fallback `dev-superadmin-secret-do-not-use-in-prod` when `JWT_SECRET_SUPERADMIN` is absent. The shared JWT verifier also permits fallback to generic `JWT_SECRET`; Super Admin should require a dedicated key.
4. **Browser token storage:** the login page writes the bearer token to `localStorage`; the dashboard layout and API client read it from there. This exposes the credential to JavaScript executing in the origin.
5. **Unwired security module:** `apps/superadmin-api/src/middleware/security.ts` contains an `X-TOTP-Code` hook, but `server.ts` does not import/register that module. The active server instead checks only the JWT `totp_verified` claim.
6. **Default seed credentials:** `packages/db/src/seeds/superadmin-seed.ts` contains a hardcoded `admin@dine-os.com` / `admin` seed password and prints the credentials. This must not ship as a usable default.
7. The worker previously logged partition-creation errors because `audit_logs` is not partitioned. Runtime verification remains pending.
8. The independent second-approver cancellation workflow and dashboard cancellation UI were not implemented in the prior source review.
9. CI for commit `c4721ba` passed typecheck/lint, unit tests and production build. The workflow does not include the Super Admin apps, so those applications remain outside that CI evidence.

**Release gate:** Super Admin must remain unavailable for real privileged operations until MFA is genuinely enrolled and verified, the dedicated JWT signing key is mandatory, default seed credentials are removed, and session handling is hardened. Do not treat the login-page smoke test as authentication acceptance.

Do not mark any item as passed until implementation and evidence support that conclusion.

## Portfolio workflow coverage snapshot — 2026-12-03

This section is the current evidence boundary for the portfolio walkthrough. The scenarios above are planned acceptance cases, not implied passes.

| Workflow group | Scope | Current status | Why |
|---|---|---|---|
| Platform setup | Super Admin client, plan/license and tenant provisioning | BLOCKED | Real Super Admin authentication has an MFA bypass; provisioning has not been exercised end to end |
| Organization | Business tenant, brands, branches and staff/outlet scope | NOT RUN | Needs synthetic tenant and role accounts |
| Menu | Categories, items, variants and price snapshots | NOT RUN | Needs isolated database and browser workflow execution |
| Recipes | Recipe setup, ingredient mapping and unit handling | NOT RUN | Needs synthetic ingredients and recipe test cases |
| Purchasing and raw materials | Suppliers, purchase/receiving, stock ledger and costing | NOT RUN | Needs isolated stock data; no writes against existing business records |
| Inventory | Adjustments, transfers, waste, recipe consumption and valuation | NOT RUN | Needs isolated database and reconciliation evidence |
| Orders and payments | Order lifecycle, discounts/tax, duplicate submission, payment and receipts | NOT RUN | Needs test cashier/account and synthetic menu/stock data |
| Reports | Branch/date filters, sales totals, inventory and CSV export | NOT RUN | Must reconcile against known synthetic transactions |
| Tenant security | Cross-tenant and cross-outlet read/write attempts | NOT RUN | Needs at least two synthetic tenants and role-scoped users |
| Super Admin security | MFA, token context, secrets, allowlist and session handling | FAIL / RELEASE BLOCKER | Source review found MFA bypass and insecure JWT fallback; see findings below |
| Browser smoke | API health and login-page rendering/validation | PASS | Four existing Playwright checks passed twice; this is not business workflow coverage |

### Intended end-to-end demonstration scenario

Once an isolated test environment and safe test identities exist, execute one coherent scenario and capture evidence at each stage:

1. Create a synthetic client business in Super Admin.
2. Confirm the client can enter its own Business Portal tenant context.
3. Create a brand and two branches.
4. Create a menu category, item and at least one variant.
5. Create a recipe linking the menu item to raw materials with explicit units.
6. Record a supplier/purchase receipt for those raw materials.
7. Verify on-hand quantities and weighted-average cost.
8. Create an order for multiple units of the menu item.
9. Verify order totals, payment, receipt and ingredient consumption.
10. Verify branch inventory after the order.
11. Run date- and branch-filtered reports and reconcile them to the synthetic order/payment/stock ledger.
12. Attempt cross-branch and cross-tenant access using restricted accounts and confirm denial.
13. Verify relevant actions are audited.

The scenario must be run on a dedicated test database with fictional records. If a required UI or API action does not exist, record it as BLOCKED or FAIL and do not simulate a successful result by editing the database behind the application.

### Current execution constraint

The assistant can inspect and update repository files through the connected GitHub integration, but cannot interact with the user's localhost browser or local PostgreSQL instance in this session. The Playwright runner is configured to use services already running on the user's machine. Therefore, source inspection and test design can be completed here; browser/database execution requires terminal output or test artifacts from the local environment.

### Authenticated portal workflow suite — implemented, execution pending

**Test file:** `apps/e2e/tests/portal-workflows.spec.ts`  
**Status:** IMPLEMENTED / NOT RUN  
**Execution requirement:** local test-account environment variables documented in `apps/e2e/README.md`.

Implemented browser coverage:
- Business Portal login using a configured test account.
- Main business module route checks, including brands, outlets, menu, recipes, inventory, purchasing, vendors, stock ledger, stock take, waste, orders, reports, finance, approvals, audit, EOD, users and settings.
- Synthetic data workflow: create a brand, menu category, menu item and raw-material catalogue item.
- Select a branch, assign the raw material with opening stock, receive a second batch at a different cost and check the displayed weighted-average cost.
- Create a recipe linked to the synthetic menu item and raw material.
- Super Admin login using a configured test account and route checks for clients, fleet, tickets, invoices, plans, licenses, versions, audit and health.
- Capture HTTP 5xx responses during the authenticated portal journeys.

The test creates persistent synthetic records with an `e2e-` timestamp suffix. It does not delete them. It does not yet create or pay a customer order, perform a cancellation/refund, or reconcile a generated report against a known order. Those workflows remain NOT RUN and require a separate order-entry/POS test path plus report assertions. The Super Admin browser test does not prove MFA; the known MFA bypass remains a release blocker.

No results from this new suite are marked PASS until the user runs it locally and provides the Playwright output.
