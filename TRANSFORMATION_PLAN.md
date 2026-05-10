# Transformation Plan

## 1. Executive Summary

**Top 10 Risks:**

- **Financial data corruption via incorrect WAC snapshots** â€” hardcoded zeros and total-cost values make COGS reports unreliable and inventory valuations fictitious (GAP-001, GAP-002, GAP-007)
- **Cross-tenant data leakage** â€” tenant boundary enforcement relies on per-route manual `withTenant()` calls rather than a global middleware guarantee; a single missed call exposes all tenants (GAP-071)
- **Audit trail atomicity failure** â€” the audit hook fires outside the DB transaction, meaning committed business events can silently lose their audit record on insert failure (GAP-021)
- **Void/Cancel/Refund paths missing or conflated** â€” Void has no pre-kitchen guard, Cancel and Refund endpoints do not exist at all, and refund-to-original-tender is unenforced, opening massive theft and operational vectors (GAP-008, GAP-009, GAP-010, GAP-011, GAP-012)
- **Self-approval bypass** â€” no API-layer check prevents a manager from approving their own override request, completely defeating dual-control (GAP-045, GAP-079)
- **Offline orders never deduct inventory** â€” synced offline orders persist to the DB but skip the deduction queue, causing permanent phantom stock (GAP-018)
- **Inter-branch transfers entirely absent** â€” no transfer entity, no IN_TRANSIT location, no sender-WAC propagation; branches cannot move stock without corrupting cost accounting (GAP-003, GAP-005)
- **Cash management workflows missing** â€” pay-in, pay-out, float drop, blind close, EOD/Z-Report, and day-reopen are all absent, leaving the cash drawer unaccountable (GAP-037 through GAP-044)
- **Manager elevation token model absent** â€” no TTL-scoped, single-use elevation token mechanism exists; override PINs are not formally modeled or audit-logged (GAP-036, GAP-081, GAP-065)
- **License/subscription not enforced at API boundary** â€” all tenants access all features regardless of plan tier; revenue gating is UI-only (GAP-074)

**Plan scope:** 9 phases spanning approximately 22 engineering-weeks. Every P0 (10 gaps) and P1 (68 gaps) gap is assigned to exactly one phase. 4 P2 gaps are deferred. Upon completion, the DineOS codebase will be fully compliant with the QSR Complete Operational Guide v2, QSR Complete Operational Guide v1, and Roles & Access Control specification across all financial, security, audit, and operational domains.

---

## 2. Architectural Decisions That Cannot Change

- **WAC-only inventory valuation.** Source: operational guide Â§7.12. All cost calculations, movement snapshots, and COGS reports must use Weighted Average Cost; no FIFO/LIFO alternatives are permitted. This constrains the redesign because every inventory movement endpoint must compute and store the WAC formula result â€” no shortcuts with raw unit cost.
- **Append-only audit log.** Source: operational guide Â§18.2. The `audit_logs` table must never allow UPDATE or DELETE operations; the hash-chain worker provides tamper evidence. This constrains the redesign because audit writes must be inside the business transaction and the table must have a DB-level trigger blocking mutations.
- **Branch isolation.** Source: operational guide Â§2.1. Every branch is a fully isolated operational unit; cross-branch data access requires explicit Owner or system-level authorization. This constrains the redesign because inter-branch transfers require a formal handoff protocol rather than direct cross-outlet writes.
- **Offline-first POS with deterministic sync.** Source: operational guide Â§19. The POS must operate fully offline; sync must apply deductions in offline-timestamp order to keep WAC computation deterministic. This constrains the redesign because offline order IDs, sync conflict handling, and deduction ordering cannot use server-generated sequences.
- **Void / Cancel / Refund are three distinct, non-mergeable paths.** Source: operational guide Â§12A.1â€“Â§12A.3. Void = pre-kitchen removal; Cancel = post-kitchen with per-item stock logic; Refund = post-payment financial reversal with no stock impact. This constrains the redesign because the three paths must have separate endpoints, separate audit events, and separate permission keys â€” they cannot share a common "reversal" handler.
- **Discount-then-tax calculation order.** Source: operational guide Â§1.2.1. Discounts reduce the subtotal before tax is calculated; service charge is added after tax as a separate line. This constrains the redesign because the tax engine must always receive the post-discount subtotal and service charge must be a distinct line on receipts and in the data model.
- **Self-approval prevention at API layer.** Source: operational guide Â§4.6. The system must reject any action where `requested_by === approved_by`; the attempt itself must be audit-logged. This constrains the redesign because every approval endpoint must include this guard â€” it cannot be optional or client-side only.
- **RBAC by permission keys, not role strings.** Source: roles document Â§Critical Rule 1. Authorization checks use `can(user, permissionKey, resource)`, never hardcoded role-name comparisons. This constrains the redesign because new features must define permission keys and seed them into role defaults rather than checking `if role === 'manager'`.
- **Auditor is strictly read-only.** Source: operational guide Â§17. The Auditor role may only write investigative flags; all other mutations must be blocked at the API layer. This constrains the redesign because a global write-block middleware for the auditor role must exist, not per-route checks.
- **Single Owner per business entity.** Source: roles document Â§Critical Rule 3. Exactly one user holds the Owner role per tenant; the Owner cannot be deleted, only transferred. This constrains the redesign because user management endpoints must enforce this invariant on role assignment.
- **Refund-to-original-tender enforced; cross-tender requires dual-manager approval.** Source: operational guide Â§12.13. Cash refund â†’ cash only; card refund â†’ card reversal only. Any cross-tender exception requires two distinct manager-tier override tokens from two different accounts. This constrains the redesign because the refund endpoint must validate payment method match AND implement a two-token approval flow for exceptions.

---

## 3. Phased Plan

### Phase 1: Audit & Tenant Security Foundation

- **Goal (one sentence):** Establish transactional audit logging, global tenant isolation, license-gate enforcement, and baseline auth audit events so that all subsequent phases build on a trustworthy security substrate.
- **GAP IDs closed:** GAP-021, GAP-071, GAP-074, GAP-064, GAP-083, GAP-084
- **Depends on phases:** none
- **Entities changed:** AuditLog, Client, SubscriptionPlan, FeatureFlag, ClientFeatureOverride
- **Modules touched:** api, db, auth, feature_flags
- **Deliverables:**
  - Files/modules to ADD:
    - `apps/api/src/middleware/tenant-guard.ts` â€” global Fastify onRequest hook that wraps every route handler in `withTenant()`, eliminating per-route manual calls.
    - `apps/api/src/middleware/license-gate.ts` â€” Fastify preHandler that resolves the tenant's subscription plan and feature overrides, rejecting gated endpoints with 403.
    - `packages/auth/src/audit-events/auth-events.ts` â€” typed audit event emitters for login, logout, and audit-settings-modified events.
  - Files/modules to MODIFY:
    - `apps/api/src/middleware/audit-hook.ts` â€” remove onSend hook; replace with `auditWrite(client, event)` function that accepts the active DB transaction ClientBase and inserts within that transaction.
    - `apps/api/src/server.ts` â€” register tenant-guard as global onRequest hook; register license-gate as global preHandler after auth.
    - `packages/db/src/rls/policies.ts` â€” add verification test helper asserting every tenant-scoped table has RLS enabled; add runtime assertion if `app.current_tenant_id` is not set.
    - `apps/api/src/routes/orders/index.ts` â€” migrate the inline audit insert at line 648 to use the new `auditWrite()` transactional helper.
    - `apps/api/src/routes/auth/index.ts` â€” emit `user:login` and `user:logout` audit events via transactional audit writer.
    - `packages/feature-flags/src/server.ts` â€” add server-side `evaluateFeatureGate(tenantId, featureKey)` that the license-gate middleware calls.
  - Files/modules to DELETE: none
- **Database migrations:**
  - Forward migration steps in order:
    1. Add `hash_prev` column (nullable text) to `audit_logs` for future hash-chain integrity; backfill with NULL.
    2. Add `audit_logs` RLS policy if not already present (`tenant_id = app.current_tenant_id`).
    3. Create DB trigger `audit_logs_immutable_trg` that blocks UPDATE and DELETE on `audit_logs` (append-only enforcement).
  - Backfill scripts required: none; new audit rows will use transactional writes going forward.
  - Reversibility: reversible â€” trigger and column can be dropped; RLS policy can be removed.
- **Test coverage required:**
  - Unit tests: `auditWrite()` inserts within transaction and rolls back on failure; `evaluateFeatureGate()` correctly merges plan defaults and overrides; tenant-guard rejects requests missing tenant context.
  - Integration tests: API route that mutates data AND fails audit insert â†’ entire transaction rolls back; request with expired subscription â†’ 403 on gated endpoint; request without `withTenant` â†’ blocked by global guard.
  - End-to-end scenarios from the guide: Â§18.2 â€” login creates audit row; Â§18.2 â€” logout creates audit row; SaaS license â€” suspended tenant gets 403.
  - **Comprehensive audit event coverage test (v1 18.2):** Assert every mandatory audit event listed in v1 18.2 fires correctly under the new transactional writer. This includes: order created, item added/removed after placement, discount applied, order held, order cancelled, order voided, payment collected, refund initiated/approved/completed, cash drawer opened without sale, shift opened/closed, staff account created/status-changed/PIN-reset, menu price changed, recipe modified, deal modified, GRN created/reversed, manual stock adjustment, wastage entry created/approved, stock transfer dispatched/received, table force-change, reservation lifecycle. This test suite must be maintained as new audit events are added in subsequent phases.
- **Rollout strategy:**
  - Feature flag name: `ff_transactional_audit`, `ff_license_gate`.
  - Tenant rollout: canary branch â†’ chain â†’ full. License gate starts in log-only mode for 1 week, then enforces.
  - Read/write compatibility window for offline POS: N/A â€” server-side only changes.
- **Rollback plan:** Disable feature flags to revert to legacy onSend audit hook and bypass license-gate middleware. The DB trigger on audit_logs can be dropped via reverse migration. No data loss because the append-only table only gains rows.
- **Estimated effort:** 2 eng-weeks.
- **Risk level:** high.
- **Risk justification:** Changing the audit write path and adding a global tenant guard touches every API route's execution path; a defect here could break all writes.

---

### Phase 2: RBAC Hardening & Manager Elevation Token Model

- **Goal (one sentence):** Implement self-approval prevention, the formal TTL-based manager elevation token model, auditor write-blocking with automated priority flag routing, kitchen financial scrubbing, and Owner POS exclusion to enforce all RBAC critical rules.
- **GAP IDs closed:** GAP-045, GAP-036, GAP-081, GAP-068, GAP-069, GAP-070, GAP-079, GAP-065
- **Depends on phases:** Phase 1
- **Entities changed:** PinOverrideLog, User, RolePermissionSet, Permission, AuditLog, NEW: AuditorPriorityFlag
- **Modules touched:** api, auth, pos_desktop, worker
- **Deliverables:**
  - Files/modules to ADD:
    - `packages/auth/src/elevation-token.ts` â€” TTL-based elevation token generator: creates a short-lived JWT with `purpose=elevation`, `permission_key`, `terminal_id`, `expires_in=120s`, single-use via JTI tracking.
    - `apps/api/src/middleware/self-approval-guard.ts` â€” Fastify preHandler for approval endpoints; compares `request.user.id` against `body.approved_by`; rejects with 403 and emits `self_approval_blocked` audit event.
    - `apps/api/src/middleware/auditor-write-block.ts` â€” Fastify preHandler that blocks all non-GET requests for users with auditor role, except POST /audit-flags.
    - `apps/api/src/services/auditor-flag-router.ts` --- subscribes to specific audit event types (self_approval_blocked, negative_stock_event, cross_tender_refund, transfer_discrepancy_disputed, aggregator_ingestion_exception, item_86_frequency_exceeded) and auto-creates priority flags for the Auditor role. Must be wired into Phases 3, 4, 6, and 8 as they produce these events. Source: v2 S17.
    - `apps/api/src/routes/orders/kds.ts` â€” dedicated KDS-facing order query endpoint that strips all financial fields from response payloads.
  - Files/modules to MODIFY:
    - `apps/api/src/routes/orders/index.ts` â€” add self-approval-guard to DELETE (void) handler; add elevation token validation that checks JTI single-use and TTL expiry.
    - `apps/pos-desktop/src/main/ipc/handlers.ts` â€” (1) at `pos:pin_override` handler: emit `manager_override_token_issued` audit event; (2) at POS login: reject users with Owner role.
    - `packages/auth/src/seeds/role-defaults.ts` â€” add auditor role with explicit read-only permission set plus `audit:flag:write`.
    - `apps/api/src/server.ts` â€” register auditor-write-block middleware globally after auth.
    - `apps/pos-desktop/src/renderer/stores/authStore.ts` â€” add client-side role check to block Owner login (defense in depth).
  - Files/modules to DELETE: none
- **Database migrations:**
  - Forward migration steps in order:
    1. Add `elevation_token_jti` column (uuid, nullable FK) to `pin_override_logs`.
    2. Add index on `pin_override_logs(used_at)` for efficient JTI lookup.
    3. Seed auditor role into `role_permission_sets` with read-only permission keys.
  - Backfill scripts required: seed script to insert auditor role permission set for all existing tenants.
  - Reversibility: reversible â€” column and seed data can be removed.
- **Test coverage required:**
  - Unit tests: self-approval-guard rejects when actor_id === approver_id; elevation token expires after TTL; elevation token rejects on second use; auditor-write-block allows GET, blocks POST/PATCH/DELETE; KDS endpoint returns zero financial fields.
  - Integration tests: manager approves own void â†’ 403 + audit log; auditor attempts order creation â†’ 403; Owner attempts POS login â†’ rejected; Kitchen staff GET /orders â†’ no financial fields.
  - End-to-end scenarios from the guide: Â§4.6 â€” self-approval prevention; Â§4.7 â€” elevation token TTL; Â§17 â€” Auditor read-only; Roles Â§Critical Rule 4 â€” Owner excluded from POS; Roles Â§Critical Rule 6 â€” Kitchen zero financial exposure.
- **Rollout strategy:**
  - Feature flag name: `ff_self_approval_guard`, `ff_elevation_token_v2`.
  - Tenant rollout: canary branch â†’ chain â†’ full.
  - Read/write compatibility window for offline POS: POS desktop update required for Owner-block and override audit logging; old POS versions continue to function but won't emit override audit events until updated.
- **Rollback plan:** Disable feature flags to bypass self-approval guard and revert to legacy PIN override flow. Auditor-write-block disabled via flag. KDS endpoint is additive. Owner POS block reverted via POS app rollback.
- **Estimated effort:** 2 eng-weeks.
- **Risk level:** medium.
- **Risk justification:** Changes are additive middleware and a new endpoint; existing order flows guarded by feature flags.

---

### Phase 3: Inventory WAC Corrections, GRN Reversal & Stock Count

- **Goal (one sentence):** Fix all WAC snapshot bugs, implement GRN reversal, add the negative-stock event flag, build the blind stock count workflow, and implement automated wastage pattern alert detection to make inventory valuation financially accurate and fraud-resistant.
- **GAP IDs closed:** GAP-001, GAP-002, GAP-007, GAP-004, GAP-006, GAP-086
- **Depends on phases:** Phase 1
- **Entities changed:** InventoryItem, InventoryMovement, WasteLog, StockAdjustment, NEW: StockCount, StockCountLine, StockCountVariance
- **Modules touched:** api, db, recipe_engine, worker
- **Deliverables:**
  - Files/modules to ADD:
    - `packages/db/src/schema/stock-count.ts` â€” schema for `stock_counts`, `stock_count_lines` (NO system_qty column to enforce blindness), and `stock_count_variances` (computed server-side on submission).
    - `apps/api/src/routes/inventory/stock-count.ts` â€” endpoints: POST /stock-counts, POST /stock-counts/:id/lines, POST /stock-counts/:id/submit, POST /stock-counts/:id/approve.
    - `apps/api/src/routes/inventory/grn-reversal.ts` â€” POST /inventory/grn/:id/reverse that subtracts at snapshotted WAC and recalculates current WAC.
  - Files/modules to MODIFY:
    - `apps/api/src/routes/inventory/index.ts` â€” (line ~245) replace `cost_at_movement: 0` with `cost_at_movement: item.wavg_cost_per_base_unit`; (line ~172) replace `cost_at_movement: qty * unitCost` with newly calculated WAC using formula `newWAC = ((existingQty * existingWAC) + (receivedQty * unitCost)) / (existingQty + receivedQty)`.
    - `packages/recipe-engine/src/deduction-pipeline.ts` â€” (line ~194) emit `negative_stock_event` to worker queue when current_stock goes below zero.
    - `apps/worker/src/inventory/deduction-worker.ts` â€” add handler for `negative_stock_event` creating audit log and branch manager notification.
    - `apps/worker/src/inventory/wastage-pattern-detector.ts` --- scheduled job (runs every 6 hours) that queries waste_logs for per-staff-member per-item frequency exceeding configurable threshold (default: 3 entries per 7-day rolling window) and total daily branch wastage cost exceeding configurable threshold. Generates Pattern Alerts to Owner and Branch Manager. Source: v1 S8.4.
    - `apps/api/src/routes/inventory/index.ts` â€” register stock-count and grn-reversal route modules.
  - Files/modules to DELETE: none
- **Database migrations:**
  - Forward migration steps in order:
    1. Create `stock_counts` table (id, tenant_id, outlet_id, status enum [open,submitted,reviewed,approved], counted_by, reviewed_by, created_at, submitted_at, approved_at).
    2. Create `stock_count_lines` table (id, tenant_id, stock_count_id FK, inventory_item_id FK, counted_qty).
    3. Create `stock_count_variances` table (id, tenant_id, stock_count_id FK, inventory_item_id FK, system_qty, counted_qty, variance_qty, variance_cost_pkr, adjustment_id nullable FK).
    4. Add `reversal_of_movement_id` column (uuid nullable FK) to `inventory_movements`.
    5. Add RLS policies to all new tables.
  - Backfill scripts required: recalculate `wavg_cost_per_base_unit` for all inventory items where `cost_at_movement` was incorrect â€” requires replaying WAC formula across movement history. **Requires human architect review.**
  - Reversibility: forward-only-with-snapshot â€” WAC recalculation overwrites incorrect values; pre-migration DB snapshot required.
- **Test coverage required:**
  - Unit tests: WAC formula with edge cases (zero stock, negative stock); GRN reversal at snapshotted WAC; blind count rejects payloads with system_qty; variance computation accuracy.
  - Integration tests: GRN â†’ WAC update â†’ reversal â†’ WAC rollback cycle; adjustment with correct WAC snapshot; negative deduction triggers audit; blind count full workflow.
  - End-to-end scenarios from the guide: Â§7.12 â€” WAC snapshot; Â§7.12 â€” GRN reversal; Â§7.8 â€” negative stock flag; Â§7.9 â€” blind count.
- **Rollout strategy:**
  - Feature flag name: `ff_wac_fix`, `ff_stock_count`.
  - Tenant rollout: canary branch â†’ chain â†’ full. WAC backfill runs per-tenant sequentially.
  - Read/write compatibility window for offline POS: N/A â€” server-side operations.
- **Rollback plan:** Pre-migration DB snapshot enables full restore if backfill produces errors. Stock count tables are additive. Feature flags disable new endpoints.
- **Estimated effort:** 2 eng-weeks.
- **Risk level:** high.
- **Risk justification:** WAC recalculation backfill touches every tenant's financial history; formula errors corrupt all valuations.

---

### Phase 4: Order Lifecycle â€” Void Guard, Cancel, Refund & Concurrency

- **Goal (one sentence):** Implement the three distinct order reversal paths (void with pre-kitchen guard, cancel with kitchen-status-aware stock reversal, refund with original-tender enforcement and dual-manager cross-tender approval), add order versioning with optimistic concurrency, and build the edit-lock mechanism.
- **GAP IDs closed:** GAP-008, GAP-009, GAP-010, GAP-011, GAP-012, GAP-014, GAP-015, GAP-016, GAP-013, GAP-022, GAP-023, GAP-077, GAP-076
- **Depends on phases:** Phase 2, Phase 3
- **Entities changed:** Order, OrderItem, Refund, Void, Payment, AuditLog, NEW: OrderEditLock (Redis)
- **Modules touched:** api, db, pos_desktop, websocket_events, printer, validators
- **Deliverables:**
  - Files/modules to ADD:
    - `apps/api/src/routes/orders/cancel.ts` â€” POST /orders/:id/cancel with per-item kitchen-status logic: pending items get stock reversed; preparing/ready/served items do NOT get stock reversed but logged as wastage. Requires manager override token. Emits `order:cancel_executed` audit event. **If order has loyalty_points_credited > 0, deduct credited points from customer balance within the same transaction (v1 S11.2 Note).**
    - `apps/api/src/routes/orders/refund.ts` â€” POST /orders/:id/refund: validates paid status; enforces refund-to-original-tender; for cross-tender, requires two distinct manager elevation tokens. Stock NEVER reversed. Emits `order:refund_executed` and `order:cross_tender_refund` audit events. **Partial refunds must recalculate tax proportionally using the same discount-then-tax formula from v2 S1.2.1 (v2 S12.13). If order has loyalty_points_credited > 0, deduct proportional points from customer balance within the same transaction (v1 S11.2 Note).**
    - `apps/api/src/routes/orders/edit-lock.ts` â€” POST /orders/:id/lock (acquire 60s TTL), DELETE /orders/:id/lock (release), GET /orders/:id/lock (check). Redis-backed. Broadcasts via WebSocket.
    - `packages/websocket-events/src/order-lock.ts` â€” typed event definitions for order lock lifecycle.
    - `packages/validators/src/api/refund.ts` â€” Zod schemas for refund request including override_tokens array.
    - `packages/validators/src/api/cancel.ts` â€” Zod schema for cancel request.
  - Files/modules to MODIFY:
    - `packages/db/src/schema/orders.ts` â€” add `version` column (integer, NOT NULL, default 1) to orders table.
    - `apps/api/src/routes/orders/index.ts` â€” PATCH: add `WHERE version = :expectedVersion`, return 409 on stale; DELETE: add pre-kitchen guard rejecting if any item has kitchen_status != 'pending'; register cancel, refund, edit-lock routes.
    - `apps/api/src/routes/sync/index.ts` â€” on sync push: check version, return conflict on stale instead of silent overwrite.
    - `apps/pos-desktop/src/main/ipc/handlers.ts` â€” add `service_charge_pkr` to printReceipt payload.
    - `packages/printer/src/adapters/GenericESCPOSAdapter.ts` â€” render service charge line on receipt.
    - `packages/db/src/schema/discounts-voids.ts` â€” add `refund_method`, `is_cross_tender`, `override_token_1_jti`, `override_token_2_jti` to refunds table.
  - Files/modules to DELETE: none
- **Database migrations:**
  - Forward migration steps in order:
    1. Add `version` (integer, NOT NULL, default 1) to `orders`.
    2. Add `refund_method`, `is_cross_tender`, `override_token_1_jti`, `override_token_2_jti` to `refunds`.
    3. Add `cancel_reason` (text nullable), `cancelled_by` (uuid nullable), `cancelled_at` (timestamptz nullable) to `orders`.
  - Backfill scripts required: version=1 default covers existing rows.
  - Reversibility: reversible â€” new columns are nullable or have defaults; Redis keys ephemeral.
- **Test coverage required:**
  - Unit tests: void rejects post-kitchen items; cancel reverses only pending stock; refund rejects mismatched tender; cross-tender needs 2 distinct managers; version increment; 409 on stale; lock TTL expiry; service charge in receipt.
  - Integration tests: full void/cancel/refund cycles; concurrent PATCH with stale version â†’ 409; edit-lock mutual exclusion.
  - End-to-end scenarios from the guide: Â§12A.1 void; Â§12A.2 cancel; Â§12A.3 refund; Â§12.13 tender match; Â§12.13 dual-manager; Â§12.9 version conflict; Â§14.6 edit-lock; Â§1.2.1 service charge.
- **Rollout strategy:**
  - Feature flag name: `ff_order_lifecycle_v2`, `ff_optimistic_concurrency`, `ff_edit_lock`.
  - Tenant rollout: canary branch â†’ chain â†’ full. Server accepts requests without version field in compatibility mode during POS update window.
  - Read/write compatibility window for offline POS: POS must be updated to send version field. Compatibility mode allows versionless requests temporarily.
- **Rollback plan:** Feature flags revert to legacy void (no pre-kitchen check), disable cancel/refund (501), bypass version checks. Redis keys auto-expire. Receipt change is additive. Refund columns nullable and backward-compatible.
- **Estimated effort:** 3 eng-weeks.
- **Risk level:** high.
- **Risk justification:** Most complex financial logic (refund-to-original-tender, dual-manager) and order mutation hot path changes; errors directly impact revenue accounting.
### Phase 5: Cash Management & End-of-Day

- **Goal (one sentence):** Build the complete cash management suite --- pay-in, pay-out, float drop, no-sale rate limiting, blind cash close, EOD/Z-Report workflow, day-reopen, and receipt reprint audit trail --- with corresponding audit events for every cash-touching operation.
- **GAP IDs closed:** GAP-037, GAP-038, GAP-039, GAP-040, GAP-041, GAP-042, GAP-043, GAP-044, GAP-024, GAP-025, GAP-026, GAP-027, GAP-030, GAP-031, GAP-085
- **Depends on phases:** Phase 4
- **Entities changed:** CashDrawerSession, BusinessDay, AuditLog, NEW: CashMovement, ZReport
- **Modules touched:** api, db, pos_desktop, worker
- **Deliverables:**
  - Files/modules to ADD:
    - `packages/db/src/schema/cash-management.ts` â€” schema for `cash_movements` table (id, tenant_id, outlet_id, register_id, session_id FK, type enum [pay_in, pay_out, float_drop, no_sale], amount_pkr, reason, performed_by, witnessed_by nullable for float drops, created_at) and `z_reports` table (id, tenant_id, outlet_id, business_day_id FK, generated_by, signed_off_by nullable, total_sales, total_refunds, total_voids, total_cancels, cash_expected, cash_actual, variance, status enum [generated, signed_off], generated_at, signed_off_at).
    - `apps/api/src/routes/cash/pay-in.ts` â€” POST /cash/pay-in: records cash added to drawer with reason and audit event.
    - `apps/api/src/routes/cash/pay-out.ts` â€” POST /cash/pay-out: records cash removed from drawer with reason, requires manager override token, emits audit event.
    - `apps/api/src/routes/cash/float-drop.ts` â€” POST /cash/float-drop: records excess cash removal, requires `witnessed_by` user ID (two-person count), emits audit event.
    - `apps/api/src/routes/cash/no-sale.ts` â€” POST /cash/no-sale: opens cash drawer without transaction, rate-limited to configurable max per shift per user (default: 3), emits audit event on each occurrence.
    - `apps/api/src/routes/cash/close.ts` â€” POST /cash/close: blind cash close â€” cashier enters counted amount without seeing system expected; server computes variance; emits audit event with variance.
    - `apps/api/src/routes/eod/index.ts` â€” POST /eod/generate: generates Z-Report after verifying prerequisites (all shifts closed, all registers closed, no open orders, no pending voids); POST /eod/sign-off: manager signs off the Z-Report; POST /eod/reopen: Owner-only day reopen with mandatory reason, audit-logged.
    - `apps/api/src/routes/orders/receipt-reprint.ts` --- POST /orders/:id/reprint: creates an audit log entry (actor, original order ID, terminal, timestamp) and returns the receipt payload with a is_duplicate: true flag. Source: v2 S20.5.
  - Files/modules to MODIFY:
    - `packages/db/src/schema/business-day.ts` â€” add `reopened_by` (uuid nullable), `reopened_at` (timestamptz nullable), `reopen_reason` (text nullable) columns.
    - `apps/api/src/routes/shifts/index.ts` â€” extend shift close to require blind cash count and compute variance before allowing closure.
    - `packages/printer/src/adapters/GenericESCPOSAdapter.ts` --- render visible DUPLICATE watermark on reprinted receipts when is_duplicate flag is set. Source: v2 S20.5.
    - `apps/api/src/server.ts` â€” register cash and eod route modules.
  - Files/modules to DELETE: none
- **Database migrations:**
  - Forward migration steps in order:
    1. Create `cash_movements` table with RLS policy.
    2. Create `z_reports` table with RLS policy.
    3. Add `reopened_by`, `reopened_at`, `reopen_reason` to `business_days`.
    4. Add `no_sale_count` (integer, default 0) to `cash_drawer_sessions` for rate-limit tracking.
  - Backfill scripts required: none.
  - Reversibility: reversible â€” new tables and columns can be dropped.
- **Test coverage required:**
  - Unit tests: pay-in/pay-out create correct cash_movements; float drop requires witnessed_by; no-sale rejects after rate limit; blind close computes variance correctly; EOD rejects if open orders exist; day reopen requires owner role.
  - Integration tests: full shift lifecycle with pay-in â†’ sales â†’ float-drop â†’ pay-out â†’ blind close â†’ variance; EOD generate â†’ sign-off; day reopen by owner creates audit trail; non-owner day reopen â†’ 403.
  - End-to-end scenarios from the guide: Â§12B.1 pay-in; Â§12B.2 pay-out; Â§12B.3 float drop two-person; Â§12B.4 no-sale rate limit; Â§12B.5 blind close; Â§20 EOD/Z-Report; Â§20.2 EOD prerequisites; Â§20.3 day reopen.
- **Rollout strategy:**
  - Feature flag name: `ff_cash_management`, `ff_eod_v2`.
  - Tenant rollout: canary branch â†’ chain â†’ full.
  - Read/write compatibility window for offline POS: POS desktop requires update to show blind close UI; old version can continue using existing shift close until updated.
- **Rollback plan:** Feature flags disable new cash endpoints (501) and revert EOD to legacy behavior. New tables are additive and can remain dormant. Business day columns are nullable.
- **Estimated effort:** 3 eng-weeks.
- **Risk level:** medium.
- **Risk justification:** New additive endpoints with clear boundaries; financial correctness depends on variance formula but does not touch existing order flow.

---

### Phase 6: Inter-Branch Stock Transfers

- **Goal (one sentence):** Build the complete inter-branch stock transfer workflow with sender WAC propagation, IN_TRANSIT virtual location tracking, receiving with discrepancy handling, and full audit trail for dispatch, receipt, and discrepancy resolution.
- **GAP IDs closed:** GAP-003, GAP-005, GAP-032, GAP-033, GAP-034
- **Depends on phases:** Phase 3
- **Entities changed:** InventoryItem, InventoryMovement, AuditLog, NEW: StockTransfer, StockTransferLine
- **Modules touched:** api, db, worker
- **Deliverables:**
  - Files/modules to ADD:
    - `packages/db/src/schema/transfers.ts` â€” schema for `stock_transfers` (id, tenant_id, from_outlet_id, to_outlet_id, status enum [draft, dispatched, in_transit, received, received_with_discrepancy, cancelled], dispatched_by, dispatched_at, received_by, received_at, approved_by for Owner approval, sender_wac_snapshot jsonb) and `stock_transfer_lines` (id, tenant_id, transfer_id FK, inventory_item_id FK, dispatched_qty, dispatched_wac, received_qty nullable, discrepancy_qty computed, discrepancy_resolved_by nullable, resolution_reason nullable).
    - `apps/api/src/routes/inventory/transfers.ts` â€” POST /transfers (create draft), POST /transfers/:id/dispatch (deducts from sender at sender WAC, increments IN_TRANSIT, emits `stock:dispatch` audit), POST /transfers/:id/receive (receiver enters received quantities, computes discrepancy, ingests at sender WAC, decrements IN_TRANSIT, emits `stock:receipt` audit), POST /transfers/:id/resolve-discrepancy (manager resolves discrepancy with reason, emits `stock:discrepancy_resolved` audit).
    - `packages/db/src/schema/inventory.ts` â€” add `location_type` enum [branch, in_transit] and `transfer_id` nullable FK to `inventory_movements` for IN_TRANSIT tracking.
  - Files/modules to MODIFY:
    - `apps/api/src/routes/inventory/index.ts` â€” register transfers route module; modify stock queries to filter by location_type=branch for normal operations and include in_transit for chain-wide views.
    - `apps/worker/src/inventory/deduction-worker.ts` â€” handle transfer deduction jobs (same WAC pipeline but with sender WAC snapshot).
  - Files/modules to DELETE: none
- **Database migrations:**
  - Forward migration steps in order:
    1. Create `stock_transfers` table with RLS.
    2. Create `stock_transfer_lines` table with RLS.
    3. Add `location_type` (text, default 'branch') to `inventory_movements`.
    4. Add `transfer_id` (uuid nullable FK) to `inventory_movements`.
  - Backfill scripts required: set `location_type = 'branch'` for all existing movements (handled by default).
  - Reversibility: reversible â€” new tables additive; columns nullable or have defaults.
- **Test coverage required:**
  - Unit tests: dispatch deducts at sender WAC and snapshots it; IN_TRANSIT increments on dispatch and decrements on receive; receiver ingests at sender WAC not own WAC; discrepancy computed correctly; chain-wide stock = sum(branch) + sum(in_transit).
  - Integration tests: full dispatch â†’ receive â†’ WAC propagation cycle; dispatch â†’ receive with discrepancy â†’ resolution; cancelled transfer restores sender stock at original WAC.
  - End-to-end scenarios from the guide: Â§7.6 â€” sender WAC at dispatch; Â§7.6 â€” IN_TRANSIT tracking; Â§7.6 â€” receiver ingests at sender WAC.
- **Rollout strategy:**
  - Feature flag name: `ff_stock_transfers`.
  - Tenant rollout: canary branch â†’ chain â†’ full.
  - Read/write compatibility window for offline POS: N/A â€” transfers are server-side dashboard operations.
- **Rollback plan:** Feature flag disables all transfer endpoints. Transfer tables are additive and can remain dormant. IN_TRANSIT movements are isolated from normal branch stock views.
- **Estimated effort:** 3 eng-weeks.
- **Risk level:** high.
- **Risk justification:** Transfer WAC propagation is the most complex inventory math in the system; errors cause chain-wide cost accounting divergence.

---

### Phase 7: Offline Sync Hardening

- **Goal (one sentence):** Ensure offline-synced orders trigger inventory deductions in timestamp order, implement the OFF- prefix ID format, preserve conflicting orders for manager resolution, and emit conflict-resolution audit events.
- **GAP IDs closed:** GAP-018, GAP-017, GAP-082, GAP-066
- **Depends on phases:** Phase 3, Phase 4
- **Entities changed:** Order, SyncSession, ConflictLog, InventoryMovement
- **Modules touched:** api, pos_desktop, sync_protocol, worker, validators
- **Deliverables:**
  - Files/modules to ADD:
    - `apps/api/src/routes/sync/conflict-resolution.ts` â€” POST /sync/conflicts/:id/resolve: Branch Manager reviews conflicting order and chooses keep, refund, or correct; emits `sync:conflict_resolved` audit event.
  - Files/modules to MODIFY:
    - `apps/api/src/routes/sync/index.ts` â€” (line ~442) after upserting offline orders, enqueue each to `inventoryQueue.add('deduct', { orderId, hlcTimestamp })` sorted by ascending HLC timestamp; on conflict, persist the order with `status=conflict` instead of dropping it.
    - `apps/pos-desktop/src/main/ipc/handlers.ts` â€” (line ~172) change offline order ID generation from plain ULID to `OFF-<BranchCode>-<TerminalId>-<UUIDv4>` format.
    - `packages/validators/src/api/orders.ts` â€” update order ID validation to accept both ULID (online) and `OFF-*` format (offline) patterns.
    - `packages/sync-protocol/src/ulid.ts` â€” add `generateOfflineOrderId(branchCode, terminalId)` factory function.
    - `packages/db/src/schema/orders.ts` â€” add `conflict` to `order_status` enum values.
    - `apps/worker/src/inventory/deduction-worker.ts` â€” add ordering guarantee: process deduction jobs by HLC timestamp ascending within each outlet to maintain WAC determinism.
  - Files/modules to DELETE: none
- **Database migrations:**
  - Forward migration steps in order:
    1. Add `conflict` to `order_status` enum.
    2. Add `resolved_by` (uuid nullable), `resolved_at` (timestamptz nullable), `resolution` (text nullable) to `conflict_logs`.
  - Backfill scripts required: none.
  - Reversibility: reversible â€” enum value addition is non-destructive; columns nullable.
- **Test coverage required:**
  - Unit tests: offline ID format validation accepts OFF- prefix and rejects malformed; HLC ordering sorts correctly across devices; conflict resolution updates order status.
  - Integration tests: sync push with 5 offline orders â†’ deductions processed in HLC order â†’ WAC matches sequential calculation; sync push with version conflict â†’ order persisted as conflict status â†’ manager resolves; offline order ID round-trips through sync.
  - End-to-end scenarios from the guide: Â§19.2 â€” offline ID format; Â§19.3 â€” deductions in timestamp order; Â§19.3 â€” conflicting orders preserved for manager resolution.
- **Rollout strategy:**
  - Feature flag name: `ff_offline_sync_v2`.
  - Tenant rollout: canary branch â†’ chain â†’ full.
  - Read/write compatibility window for offline POS: POS desktop update required for new ID format. During transition, server accepts both ULID and OFF- formats. Old POS versions continue creating ULID IDs; these still deduct correctly but lack visual offline indicator.
- **Rollback plan:** Feature flag reverts to legacy sync behavior (no deduction queueing, no conflict preservation). Offline IDs from updated POS clients remain valid. Conflict status orders can be manually resolved.
- **Estimated effort:** 2 eng-weeks.
- **Risk level:** high.
- **Risk justification:** Changes to the sync pipeline's deduction ordering directly affect WAC determinism; incorrect ordering produces divergent inventory valuations across branches.

---

### Phase 8: Aggregator Integration & Item 86

- **Goal (one sentence):** Add the Aggregator order type, aggregator configuration, aggregator reconciliation, and Item 86 (out-of-stock) event system with corresponding audit events.
- **GAP IDs closed:** GAP-046, GAP-047, GAP-048, GAP-035, GAP-028, GAP-029
- **Depends on phases:** Phase 4
- **Entities changed:** Order, AuditLog, NEW: AggregatorConfig, Item86Event
- **Modules touched:** api, db, delivery, reports_engine
- **Deliverables:**
  - Files/modules to ADD:
    - `packages/db/src/schema/aggregator.ts` â€” schema for `aggregator_configs` (id, tenant_id, outlet_id, platform enum [foodpanda, careem, custom], commission_pct, settlement_cycle_days, tax_treatment enum [inclusive, exclusive], api_key_encrypted, is_active) and `item_86_events` (id, tenant_id, outlet_id, menu_item_id, triggered_by, triggered_at, reversed_by nullable, reversed_at nullable, reason).
    - `apps/api/src/routes/aggregator/index.ts` â€” CRUD for aggregator configs; POST /aggregator/orders/ingest for manual or webhook order ingestion that creates order with type='aggregator' and emits `aggregator:order_ingested` audit event.
    - `apps/api/src/routes/menu/item-86.ts` â€” POST /menu/items/:id/86 (trigger 86, emits audit), POST /menu/items/:id/un-86 (reverse, emits audit).
    - `packages/reports-engine/src/aggregator/reconciliation.ts` â€” aggregator reconciliation report query: orders by platform, commission calculations, settlement period grouping.
  - Files/modules to MODIFY:
    - `packages/db/src/schema/orders.ts` â€” add `aggregator` to `order_type` enum.
    - `packages/delivery/src/order-mapper.ts` â€” extend mapper to create orders with type='aggregator' and map platform-specific fields.
    - `apps/api/src/server.ts` â€” register aggregator and item-86 route modules.
  - Files/modules to DELETE: none
- **Database migrations:**
  - Forward migration steps in order:
    1. Create `aggregator_configs` table with RLS.
    2. Create `item_86_events` table with RLS.
    3. Add `aggregator` to `order_type` enum.
  - Backfill scripts required: none.
  - Reversibility: reversible â€” new tables and enum value additive.
- **Test coverage required:**
  - Unit tests: aggregator order creation with correct type; commission calculation; 86 event prevents item from appearing in available menu; un-86 restores availability.
  - Integration tests: aggregator order ingest â†’ audit logged; 86 trigger â†’ menu item unavailable on POS â†’ un-86 â†’ available again; reconciliation report matches manual calculation.
  - End-to-end scenarios from the guide: Â§21.3 aggregator order type; Â§21.2 aggregator config; Â§21.5 reconciliation.
- **Rollout strategy:**
  - Feature flag name: `ff_aggregator`, `ff_item_86`.
  - Tenant rollout: all-at-once â€” aggregator is opt-in via config; item 86 is universally useful.
  - Read/write compatibility window for offline POS: N/A â€” aggregator is server/dashboard; item 86 syncs via existing menu sync.
- **Rollback plan:** Feature flags disable aggregator endpoints and item 86 routes. Tables remain dormant. Enum addition is non-destructive.
- **Estimated effort:** 2 eng-weeks.
- **Risk level:** low.
- **Risk justification:** Entirely additive feature with no impact on existing order or inventory flows; aggregator config is opt-in per outlet.

---

### Phase 9: Reports Suite

- **Goal (one sentence):** Build all 15 missing operational reports as pure query functions in the reports engine with corresponding API endpoints and dashboard pages.
- **GAP IDs closed:** GAP-050, GAP-051, GAP-052, GAP-053, GAP-054, GAP-055, GAP-056, GAP-057, GAP-058, GAP-059, GAP-060, GAP-061, GAP-062, GAP-063, GAP-078
- **Depends on phases:** Phase 4, Phase 5, Phase 6, Phase 8
- **Entities changed:** none (read-only queries against existing entities)
- **Modules touched:** reports_engine, api, web_dashboard
- **Deliverables:**
  - Files/modules to ADD:
    - `packages/reports-engine/src/sales/hourly.ts` â€” hourly sales breakdown by hour bucket with order count and revenue.
    - `packages/reports-engine/src/sales/product-mix.ts` â€” product mix report: qty sold, revenue, and percentage contribution per menu item.
    - `packages/reports-engine/src/operations/void-cancel-refund.ts` â€” combined VCR report with separate sections, counts, amounts, and actor details.
    - `packages/reports-engine/src/operations/discount.ts` â€” discount report: discount count, total discount value, by reason, by cashier.
    - `packages/reports-engine/src/finance/payment-tender.ts` â€” payment breakdown by tender type with totals and percentages.
    - `packages/reports-engine/src/inventory/valuation.ts` â€” inventory valuation at WAC: item, qty, WAC, total value.
    - `packages/reports-engine/src/inventory/stock-movement.ts` â€” stock movement log: GRN, adjustment, deduction, transfer, wastage with WAC snapshots.
    - `packages/reports-engine/src/inventory/in-transit.ts` â€” in-transit stock report: items currently in IN_TRANSIT with transfer details.
    - `packages/reports-engine/src/finance/drawer-movement.ts` â€” drawer movement report: pay-in, pay-out, float-drop, no-sale by session. Must include a drop-reconciliation sub-view: all float drops vs. safe deposits for the day, with variance if any (v2 S12B.6).
    - `packages/reports-engine/src/finance/z-report-history.ts` â€” Z-report history with sign-off status and variance summaries.
    - `packages/reports-engine/src/operations/item-86-history.ts` â€” item 86 event history with duration, trigger/reversal actors.
    - `packages/reports-engine/src/aggregator/reconciliation-report.ts` â€” aggregator reconciliation: orders, commission, settlement by platform.
    - `packages/reports-engine/src/operations/cross-tender-refund.ts` â€” cross-tender refund report with dual-approval details.
    - `packages/reports-engine/src/sync/version-conflict-log.ts` â€” version conflict log: conflict events, resolutions, actors.
    - `packages/reports-engine/src/operations/manager-override.ts` â€” manager override report: overrides by manager, permission, terminal, time.
    - `apps/api/src/routes/reports/index.ts` â€” register all new report endpoints under GET /reports/*.
  - Files/modules to MODIFY:
    - `apps/web-dashboard/src/app/(dashboard)/reports/page.tsx` â€” add navigation entries for all 15 new reports.
  - Files/modules to DELETE: none
- **Database migrations:**
  - Forward migration steps in order: none â€” reports are read-only queries.
  - Backfill scripts required: none.
  - Reversibility: reversible â€” endpoints and query files are fully additive.
- **Test coverage required:**
  - Unit tests: each report query function returns correct aggregation given test fixture data; edge cases with zero rows, date range boundaries, multi-outlet filtering.
  - Integration tests: each report endpoint returns 200 with expected structure; permission gating ensures only authorized roles access each report; outlet-scoped reports exclude other outlets' data.
  - End-to-end scenarios from the guide: Â§18.1 â€” all report types enumerated.
- **Rollout strategy:**
  - Feature flag name: none â€” reports are read-only and safe to enable immediately.
  - Tenant rollout: all-at-once.
  - Read/write compatibility window for offline POS: N/A â€” reports are dashboard-only.
- **Rollback plan:** Remove report route registrations to disable endpoints. Query functions remain in codebase as dead code. Dashboard navigation entries can be hidden via conditional rendering.
- **Estimated effort:** 3 eng-weeks.
- **Risk level:** low.
- **Risk justification:** Pure read-only queries with no write side effects; risk is limited to incorrect aggregation logic in individual reports.
## 4. Module-by-Module Refactor Order

| Module | First Phase Touching It | Last Phase Touching It | Risk | Reason |
|--------|------------------------|------------------------|------|--------|
| api | Phase 1 | Phase 9 | high | Core business logic host; touched by every phase for new endpoints, middleware, and guards |
| db | Phase 1 | Phase 8 | high | Schema migrations across 8 phases; each migration must be backward-compatible with prior phases |
| auth | Phase 1 | Phase 7 | high | JWT, elevation tokens, audit writers, and self-approval guard are security-critical primitives |
| pos_desktop | Phase 2 | Phase 7 | medium | Client-side changes require coordinated rollout with server; offline behavior adds complexity |
| worker | Phase 3 | Phase 7 | medium | Deduction pipeline ordering and negative-stock events affect financial accuracy |
| recipe_engine | Phase 3 | Phase 3 | medium | Negative stock flag emission is a targeted change but in a financially sensitive pipeline |
| feature_flags | Phase 1 | Phase 1 | low | Server-side feature gate evaluation is additive |
| validators | Phase 4 | Phase 7 | low | Zod schema additions are purely additive |
| websocket_events | Phase 4 | Phase 4 | low | New typed event definitions with no breaking changes to existing events |
| printer | Phase 4 | Phase 4 | low | Additive service charge line rendering |
| sync_protocol | Phase 7 | Phase 7 | medium | Offline ID format change requires coordinated POS update |
| delivery | Phase 8 | Phase 8 | low | Aggregator order mapper extension is additive |
| reports_engine | Phase 8 | Phase 9 | low | Pure read-only query functions with no write side effects |
| web_dashboard | Phase 9 | Phase 9 | low | Dashboard navigation additions are additive |
| superadmin_api | â€” | â€” | none | Not touched by this plan |
| superadmin_web | â€” | â€” | none | Not touched by this plan |
| kds_desktop | â€” | â€” | none | Not directly touched; benefits from Phase 2 KDS endpoint |
| mobile | â€” | â€” | none | Not directly touched; benefits from new API endpoints |

---

## 5. Backward Compatibility & Deployment

### Feature Flags Table

| Flag Name | Default | Owning Phase | Owners | Sunset Condition |
|-----------|---------|-------------|--------|-----------------|
| `ff_transactional_audit` | off | Phase 1 | API team | Remove after 2 weeks at 100% with zero audit write failures |
| `ff_license_gate` | log-only | Phase 1 | Platform team | Enforce after 1 week log-only; remove after 4 weeks enforcing |
| `ff_self_approval_guard` | off | Phase 2 | API team | Remove after 2 weeks at 100% with confirmed audit trail |
| `ff_elevation_token_v2` | off | Phase 2 | Auth team | Remove after all POS terminals updated and legacy override path decommissioned |
| `ff_wac_fix` | off | Phase 3 | Inventory team | Remove after WAC backfill verified per-tenant; never sunset until all tenants backfilled |
| `ff_stock_count` | off | Phase 3 | Inventory team | Remove after 4 weeks at 100% |
| `ff_order_lifecycle_v2` | off | Phase 4 | Orders team | Remove after 4 weeks at 100% with cancel/refund audit coverage verified |
| `ff_optimistic_concurrency` | compatibility | Phase 4 | Orders team | Move to strict after all POS terminals send version field; remove 2 weeks after strict |
| `ff_edit_lock` | off | Phase 4 | Orders team | Remove after 4 weeks at 100% |
| `ff_cash_management` | off | Phase 5 | Finance team | Remove after 4 weeks at 100% |
| `ff_eod_v2` | off | Phase 5 | Finance team | Remove after 4 weeks at 100% |
| `ff_stock_transfers` | off | Phase 6 | Inventory team | Remove after 4 weeks at 100% |
| `ff_offline_sync_v2` | off | Phase 7 | Sync team | Remove after all POS terminals updated and legacy sync decommissioned |
| `ff_aggregator` | off | Phase 8 | Integrations team | Permanent â€” opt-in per tenant |
| `ff_item_86` | off | Phase 8 | Menu team | Remove after 2 weeks at 100% |

### DB Migration Ordering Across Phases

1. **Phase 1:** audit_logs hash_prev + immutable trigger + RLS
2. **Phase 2:** pin_override_logs elevation_token_jti + auditor role seed
3. **Phase 3:** stock_counts + stock_count_lines + stock_count_variances + inventory_movements reversal FK + WAC backfill
4. **Phase 4:** orders.version + refunds cross-tender columns + orders cancel columns + order_status conflict enum (shared with Phase 7)
5. **Phase 5:** cash_movements + z_reports + business_days reopen columns + cash_drawer_sessions no_sale_count
6. **Phase 6:** stock_transfers + stock_transfer_lines + inventory_movements location_type + transfer_id
7. **Phase 7:** order_status conflict enum (if not done in Phase 4) + conflict_logs resolution columns
8. **Phase 8:** aggregator_configs + item_86_events + order_type aggregator enum
9. **Phase 9:** none

All migrations are forward-compatible: each adds new tables, columns, or enum values without modifying existing column types or removing anything. Migrations within each phase are ordered by FK dependency (parent tables before children).

### Tenant Rollout Sequence and Gating Criteria

1. **Canary branch:** Single branch of a single tenant (ideally a demo/test tenant). Run for 48 hours minimum. Gating: zero error rate increase, audit log consistency check passes, no data corruption signals.
2. **Chain rollout:** All branches of 2-3 production tenants. Run for 1 week. Gating: financial reports match manual spot-checks, zero cross-tenant data exposure, WAC values verified against manual calculation for sample items.
3. **Full rollout:** All tenants. Gating: canary and chain metrics sustained.

### Offline POS Read/Write Compatibility Windows

| Phase | Compatibility Concern | Window | Resolution |
|-------|----------------------|--------|------------|
| Phase 2 | POS must block Owner login | POS update required | Old POS allows Owner login; server should also reject Owner POS tokens as defense-in-depth |
| Phase 4 | POS must send `version` field on order mutations | Server runs in compatibility mode (accepts versionless requests) | After all terminals updated, switch `ff_optimistic_concurrency` to strict |
| Phase 7 | POS must generate OFF- prefix IDs | Server accepts both ULID and OFF- format | After all terminals updated, consider deprecation warning for plain ULID offline orders |

### License/Feature-Gate Compatibility During Rollout

Phase 1 introduces the license gate in log-only mode first. During this window:
- All requests proceed normally but 403-worthy requests are logged
- After 1 week, the team reviews logs to identify false positives (tenants that should have access but would be blocked)
- Corrections are made via `client_feature_overrides` before switching to enforce mode
- Feature flags for subsequent phases automatically respect the license gate â€” gated features behind higher-tier plans are blocked server-side even if the client UI shows them

---

## 6. Changes That Require Human Architect Review (No Autonomous AI Coding)

1. **WAC math (any change)** â€” GAP-001, GAP-002, GAP-003, GAP-007. The WAC formula `((existingQty Ã— existingWAC) + (newQty Ã— newCost)) / (existingQty + newQty)` and its reversal variant must be reviewed by a human for edge cases (zero division, negative quantities, rounding behavior at numeric(14,4) precision). The WAC backfill script that recalculates historical values is especially critical.

2. **Audit log schema and append-only enforcement** â€” GAP-021, GAP-064. The DB trigger that blocks UPDATE/DELETE on `audit_logs` and the migration of the audit write path from `onSend` to in-transaction must be reviewed to ensure no audit gap exists during the transition and that the trigger cannot be circumvented by superuser connections.

3. **Tenant boundary enforcement** â€” GAP-071. The global tenant-guard middleware and RLS policy verification must be reviewed to ensure no route can bypass tenant isolation. The interaction between the global guard and routes that intentionally operate cross-tenant (superadmin API, sync heartbeat) must be explicitly mapped.

4. **Refund-to-original-tender + cross-tender dual-approval flow** â€” GAP-011, GAP-012, GAP-023. The refund endpoint's tender matching logic and the dual-manager token validation (two distinct `actor_id` values, both valid elevation tokens, both unexpired) must be reviewed for race conditions and token replay attacks.

5. **Offline order ID generation** â€” GAP-017. The `OFF-<BranchCode>-<TerminalId>-<UUIDv4>` format must be reviewed for collision probability, interaction with existing ULID-based ID indexes, and sync conflict resolution behavior when both formats coexist.

6. **License / feature-gate evaluation** â€” GAP-074. The `evaluateFeatureGate()` merge logic (platform defaults â†’ plan defaults â†’ client overrides) must be reviewed for correct precedence ordering and edge cases (expired plan, suspended tenant, missing plan record).

7. **Super Admin boundary code** â€” GAP-071. The interaction between the tenant-guard middleware and the superadmin API (which operates cross-tenant by design) must be reviewed to ensure the guard correctly exempts superadmin routes while still enforcing IP allowlist and TOTP.

8. **Self-approval-prevention guard** â€” GAP-045, GAP-079. The guard's comparison logic must be reviewed to ensure it correctly handles all approval surfaces (void, cancel, refund, discount, pay-out) and that the audit event for blocked attempts captures sufficient forensic detail.

---

## 7. Open Questions Returned to the Owner

1. **WAC backfill scope and validation method.**
   - Question: Should the WAC backfill script recalculate all historical `wavg_cost_per_base_unit` values from the beginning of each tenant's inventory history, or only correct items with known `cost_at_movement = 0` entries?
   - Why the plan cannot proceed without it: The backfill script in Phase 3 could either replay the entire movement history (most accurate but slow and risky) or patch only the known-broken entries (faster but may miss cascading WAC errors).
   - GAP IDs blocked: GAP-001, GAP-002
   - Suggested decision options:
     - (A) Full replay from first GRN per tenant â€” most accurate, highest risk, requires extended maintenance window.
     - (B) Patch only movements with `cost_at_movement = 0` or `cost_at_movement = qty * unitCost` â€” targeted fix, lower risk, may leave some WAC drift.
     - (C) Full replay but only for tenants created after a certain date (recent tenants with less history) and option B for older tenants.

2. **Cross-tender refund frequency expectation.**
   - Question: Is cross-tender refund expected to be a rare exception (< 1% of refunds) or a routine operation? This affects whether the dual-manager approval UX should be optimized for speed or security.
   - Why the plan cannot proceed without it: The UI/UX design for the dual-manager approval flow depends on whether managers will do this multiple times per shift or once per month.
   - GAP IDs blocked: GAP-012
   - Suggested decision options:
     - (A) Rare exception â€” full modal workflow with explicit reason entry, both managers must enter PIN sequentially.
     - (B) Routine â€” streamlined dual-PIN entry on a single screen with pre-selected reason dropdown.

3. **No-sale rate limit configuration.**
   - Question: What is the correct default no-sale rate limit per shift per cashier, and should it be configurable per-tenant or hardcoded?
   - Why the plan cannot proceed without it: The guide says "rate-limited" but does not specify the exact number.
   - GAP IDs blocked: GAP-040
   - Suggested decision options:
     - (A) Default 3 per shift, configurable per-tenant in settings.
     - (B) Default 5 per shift, hardcoded.
     - (C) Default 3 per shift, configurable per-branch.

4. **Aggregator webhook vs. manual ingestion priority.**
   - Question: Should the aggregator order ingestion endpoint support webhook-based automatic ingestion from platforms (Foodpanda, Careem) in Phase 8, or should it be manual-entry-only with webhook support deferred?
   - Why the plan cannot proceed without it: Webhook support requires HMAC signature verification, retry handling, and idempotency â€” significantly more work than manual entry.
   - GAP IDs blocked: GAP-046, GAP-047
   - Suggested decision options:
     - (A) Manual entry only in Phase 8; webhook support as a follow-up phase.
     - (B) Both manual and webhook in Phase 8, extending the phase to 3 eng-weeks.
     - (C) Webhook only (no manual entry) â€” assumes all aggregator platforms have webhook capability.

5. **Edit-lock broadcast scope.**
   - Question: Should the edit-lock WebSocket broadcast be scoped to the same outlet only, or should it broadcast to all devices across the tenant?
   - Why the plan cannot proceed without it: The broadcast scope affects whether a manager on the dashboard (tenant-wide view) sees lock status for all outlets or only their current outlet.
   - GAP IDs blocked: GAP-016
   - Suggested decision options:
     - (A) Outlet-scoped â€” only devices connected to the same outlet receive lock events.
     - (B) Tenant-scoped â€” all devices across all outlets receive lock events (more data but enables cross-outlet visibility).

---

## 8. Deferred (P2) and Tech Debt (P3)

### P2 Deferred Bucket

| GAP ID | Title | Deferral Rationale |
|--------|-------|--------------------|
| GAP-019 | Loyalty events not queued during offline | Loyalty system itself is not yet implemented; offline queuing is meaningless without the base feature. Defer until loyalty module is built. |
| GAP-049 | Item 86 aggregator-update checklist absent | Item 86 core functionality is built in Phase 8; the aggregator-specific checklist UI is a polish item that can follow after aggregator integration is validated in production. |
| GAP-087 | Held order auto-cancel timeout not implemented | Not security or financial critical. Orders on hold do not affect revenue accounting. Can be added as a background timer job after Phase 4 stabilizes the order lifecycle. Source: v1 S12.10. |
| GAP-088 | Reservation no-show automation absent | Reservation subsystem is operational convenience, not financial/security critical. No-show flagging is a timer-based feature that can be added independently after core compliance is achieved. Source: v1 S11.3. |

### P3 Tech Debt Backlog

(No P3 gaps exist in the current gap register.)
