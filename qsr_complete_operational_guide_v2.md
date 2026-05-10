> **QSR MANAGEMENT SYSTEM**
>
> COMPLETE OPERATIONAL GUIDE — VERSION 2 (COMPILED)
>
> Full Business Logic, Workflows & System Behavior — All Roles, All Modules
>
> Companion to: `qsr_roles_access_control.md` — both documents are required together.

**PURPOSE.** This document is the complete, build-ready operational specification for the QSR Management System. It supersedes `qsr_complete_opertional_guide.md` (v1). It preserves every workflow from v1, integrates the **14 approved operational additions** from the evaluation review, fixes grounding inconsistencies against the Roles & Access Control document, and adds an explicit roles-grounding matrix.

**RULE.** If any workflow described here conflicts with `qsr_roles_access_control.md`, the **Roles document wins** for permission/scope questions and this document wins for operational/workflow questions. Conflicts must be reported to the Owner before implementation.

---

## CHANGE LOG (v1 → v2)

The following changes were applied. All other v1 content is preserved verbatim in intent; only the items below are added or replaced.

| # | Addition / Change | Section(s) Affected |
|---|---|---|
| 1 | **Inventory costing method = Weighted Average Cost (WAC)** explicitly defined and locked | §7.2, §7.5, new §7.12 |
| 2 | **Void vs Cancel vs Refund** formally separated with distinct workflows, actors, stock effects | new §12A, §12.13 |
| 3 | **Tax calculation order = Discount-then-Tax** explicitly stated | §1.2, §12.12 |
| 4 | **Real-time item 86** from Kitchen → POS → Waiter App | §9.8, §13.4, new §13.7 |
| 5 | **Concurrent order edit → optimistic locking with version numbers** (replaces "last write wins") | §12.9, §14.6 |
| 6 | **Cash drawer operations** (pay-in, pay-out, float drop, blind close) | new §12B |
| 7 | **EOD / Z-Report** (branch-level day close, distinct from shift close) | new §20 |
| 8 | **Refund to original tender enforced** (cross-tender refund requires dual-manager approval) | §12.13 |
| 9 | **Offline order ID format** = `OFF-<BranchCode>-<TerminalId>-<UUID>` to prevent collisions | §19.2, §19.3 |
| 10 | **Aggregator order ingestion** (Foodpanda / Careem manual workflow) | new §21 |
| 11 | **In-transit inventory state** for inter-branch transfers | §7.6 |
| 12 | **Self-approval prevention** for discounts, refunds, voids, wastage approvals | §4.6, §12.8, §12.13, §8.3 |
| 13 | **Blind stock count is mandatory** (system quantity hidden during count entry) | §7.9 |
| 14 | **Manager elevation token (TTL-based)** as the formal model behind "manager PIN approvals" | new §4.7 |
| — | Roles-grounding matrix added | new §22 |
| — | Independent evaluation notes (non-binding) added | new §23 |

---

## SECTION 1 — BUSINESS OWNER: GLOBAL CONFIGURATION & SETUP

All content from v1 §1.1 through §1.9 is retained as-is, with the following clarification added to §1.2 Tax Configuration:

### 1.2.1 Tax Calculation Order (NEW — Addition #3)

> **RULE.** The system applies taxes **after** discounts. Calculation order on every transaction is fixed and non-configurable to guarantee receipt and FBR-compliance consistency:
>
> 1. `line_subtotal = unit_price × quantity` (per line, by variant)
> 2. `line_after_addons = line_subtotal + sum(addon_price_adjustments)`
> 3. `order_subtotal = sum(line_after_addons)`
> 4. `order_after_deal = order_subtotal − deal_discount` (auto-applied deals first)
> 5. `order_after_manual_discount = order_after_deal − manual_discount`
> 6. `tax = order_after_manual_discount × effective_tax_rate` (per item tax rate if overridden, else branch default, else global default)
> 7. `order_after_tax = order_after_manual_discount + tax` (exclusive tax) **OR** `tax_component = order_after_manual_discount − (order_after_manual_discount ÷ (1 + tax_rate))` (inclusive tax)
> 8. `delivery_charge` is added **after** tax and is itself non-taxable unless the Owner explicitly toggles "Tax delivery charge = Yes".
> 9. `service_charge` (if configured) is added after tax, separate from tax, and is its own line on the receipt.
> 10. `grand_total = order_after_tax + delivery_charge + service_charge − loyalty_redemption − voucher_value`
>
> Currency precision: PKR rounded to the nearest integer rupee at `grand_total` only. Sub-rupee values are kept internally for tax reports but never displayed on customer receipts.

Receipts must show, in order: Subtotal, Discount (if any), Taxable Amount, Tax (with rate), Service Charge (if any), Delivery Charge (if any), Loyalty/Voucher Redemption (if any), **Grand Total**.

---

## SECTION 2 — BRANCH CREATION & MANAGEMENT

All v1 content retained. No changes.

---

## SECTION 3 — BRANCH PHYSICAL LAYOUT SETUP

All v1 content retained. No changes.

---

## SECTION 4 — STAFF MANAGEMENT

All v1 §4.1 through §4.5 retained. The following new subsections are added.

### 4.6 Self-Approval Prevention (NEW — Addition #12)

> **RULE.** No staff member may approve their own request, regardless of role. The system enforces this at the API layer, not just the UI.

Blocked self-approval scenarios (non-exhaustive):

- A Cashier cannot approve their own discount even if they are temporarily acting as Branch Manager on a multi-role account (multi-role is not supported, but the rule stands defensively).
- A Branch Manager cannot approve their own refund request, their own void, their own wastage entry above threshold, their own stock adjustment above threshold, or their own discount applied via their own POS session.
- A Store Keeper cannot approve their own wastage above threshold or their own stock adjustment above threshold.
- An Owner approving an action initiated by themselves is **allowed only** if the action is a global configuration change (taxes, menu, deals). Owner-initiated refunds and discounts at a branch terminal are still blocked from self-approval and must be approved by another manager-tier user (second Branch Manager, second Owner-tier admin if configured, or recorded with a written self-justification log entry that triggers a high-priority Auditor flag).

When a self-approval is attempted, the system response is exactly: `Self-approval not permitted. Request a different approver.` The attempt is itself audit-logged with actor, action, target record, and timestamp.

### 4.7 Manager Elevation Token (NEW — Addition #14)

Replaces the loose "manager enters PIN per action" model with a formal short-lived elevation token.

- When a Branch Manager (or higher) enters their PIN on a Cashier/Waiter terminal to approve an action, the system issues an **Elevation Token** scoped to:
 - the specific terminal (terminal ID),
 - the specific cashier session (session ID),
 - a time-to-live (TTL), default **60 seconds**, configurable 30–300 seconds,
 - and a permission set (e.g., `discount.override`, `refund.approve`, `order.void`, `item.remove.after_kitchen_send`).
- During the TTL, the cashier may perform **only the specific action class authorized**. Any other manager-gated action requires a fresh elevation.
- Tokens are single-use for refunds and voids. For repeated discount approvals during a rush, a Manager can issue an extended elevation (`discount.override`, TTL up to 30 minutes) explicitly through the manager dashboard — this is the only "floating authority" pattern allowed.
- Every token issuance and every action authorized under it is audit-logged with: token ID, issuer, terminal, session, scope, TTL, actions authorized, expiry.

---

## SECTION 5 — SHIFT SCHEDULING & ATTENDANCE MANAGEMENT

All v1 content retained. No changes.

---

## SECTION 6 — SUPPLIER MANAGEMENT

All v1 content retained. No changes.

---

## SECTION 7 — INVENTORY MANAGEMENT

All v1 §7.1 through §7.4 retained. The following changes apply.

### 7.5 Stock Entry: Goods Received Note (GRN) — UPDATED

All v1 steps retained. Step 4 (Stock Update) is now governed by the explicit costing method in §7.12.

### 7.6 Inter-Branch Stock Transfer — UPDATED (Addition #11)

The v1 6-step flow is replaced with the following stateful flow that introduces an explicit `IN_TRANSIT` virtual location:

| Step | Action | Stock Effect |
|---|---|---|
| 1 | Sending BM (or Owner) creates Transfer Request | No stock movement |
| 2 | Approval (if required) | No stock movement |
| 3 | **Dispatch Confirmed** by sending branch | Stock decremented at sending branch; **incremented at virtual `IN_TRANSIT/<TransferId>` location** |
| 4 | **In Transit** state — visible to both branches and Owner | Reports show: Sending Branch on-hand, Receiving Branch on-hand, plus a separate "In Transit" line per item per transfer |
| 5 | Receiving branch confirms receipt with actual quantities | Stock decremented from `IN_TRANSIT`; incremented at receiving branch at sending branch's WAC at time of dispatch |
| 6 | If discrepancy: short-received quantity stays in `IN_TRANSIT` flagged as `DISPUTED`; Owner notified | Discrepancy resolved either as wastage-in-transit (Owner approves) or as receiving-branch shortfall (Owner approves) — only after Owner action does the IN_TRANSIT balance go to zero |

> **RULE.** At any point in time, `Sending.OnHand + IN_TRANSIT + Receiving.OnHand` for items in active transfers equals the pre-dispatch total. Reports must never show this stock as missing.

### 7.7 Manual Stock Adjustment

All v1 content retained. Self-approval prevention from §4.6 applies: a Branch Manager cannot approve a stock adjustment they themselves entered.

### 7.8 Live Auto-Deduction on Sale

All v1 content retained. Negative stock continues to be allowed and flagged. Costing on deduction follows §7.12 (WAC at time of deduction).

### 7.9 Stock Count (Physical Inventory Count) — UPDATED (Addition #13)

All v1 7-step flow retained, with the following mandatory change to Step 2:

> **RULE.** **Blind count is mandatory.** During count entry, the counter (Store Keeper) must NOT see the system quantity. The count sheet — whether printed or on screen — displays only: item name, code, category, recipe unit, and an empty quantity field. The system quantity is revealed only **after** the counter submits their counted value, at the variance review step performed by the Branch Manager.
>
> The previous v1 phrasing "system quantities visible (optional)" is removed.

Cycle counting (partial-scope counts) is supported in addition to full periodic counts. The Branch Manager can launch a count session restricted to one category, one supplier's items, or a specific high-value subset.

### 7.10 Low Stock Alerts

All v1 content retained.

### 7.11 Inventory Reports

All v1 content retained, plus a new report:

- **In-Transit Stock Report** — per item, per active transfer: sending branch, receiving branch, dispatched quantity, dispatch date, expected receipt date, current state (`DISPATCHED` / `IN_TRANSIT` / `DISPUTED`).

### 7.12 Inventory Costing Method — Weighted Average Cost (NEW — Addition #1)

> **RULE.** The system uses **Weighted Average Cost (WAC)** as its single, business-wide inventory costing method. FIFO, LIFO, and Standard Cost are not supported. This is non-configurable.

Formulas:

- On GRN posting:
 `new_avg_cost = ((old_qty_base × old_avg_cost) + (received_qty_base × received_unit_cost_base)) ÷ (old_qty_base + received_qty_base)`
- On sale deduction (recipe-driven):
 `cogs_line = deducted_qty_base × current_avg_cost`
- On wastage deduction:
 `wastage_cost = wasted_qty_base × current_avg_cost`
- On inter-branch transfer (§7.6 Step 5):
 receiving branch ingests stock at the **sending branch's WAC at dispatch time**, not at original purchase price, and the receiving branch's own WAC is recomputed using the formula above.
- On negative stock event:
 if `old_qty_base ≤ 0` at GRN time, `new_avg_cost = received_unit_cost_base` (no division by negative or zero).
- On GRN reversal:
 the reversal subtracts the original received quantity at the **WAC that prevailed at GRN time** (snapshot stored on the GRN record), not at current WAC. This avoids cost drift on reversals.

> **RULE.** Every stock-affecting transaction must store a snapshot of the WAC used. Historical reports must be reproducible: re-running a P&L for last month must produce the same numbers regardless of today's WAC.

Unit of cost: PKR per Base Unit, stored to 4 decimal places internally, displayed to 2 decimals.

---

## SECTION 8 — WASTAGE MANAGEMENT

All v1 §8.1 through §8.5 retained. Self-approval prevention from §4.6 applies to §8.3: a Branch Manager cannot approve a wastage entry they themselves recorded — it must be approved by the Owner or by another Branch Manager assigned to the branch.

---

## SECTION 9 — MENU MANAGEMENT

All v1 §9.1 through §9.7 retained.

### 9.8 Branch Menu Availability Management — UPDATED (Addition #4)

The v1 two actions (`MARK ITEM UNAVAILABLE`, `ACTIVATE / DEACTIVATE DEAL`) are retained for the Branch Manager. The new path below is added: kitchen-initiated 86 ("out of stock") is now real-time and propagates to both Cashier POS and Waiter App **without** requiring a Branch Manager action.

- Kitchen Staff at a station presses **"86 / Mark Out of Stock"** on the KDS for a specific item.
- Within 2 seconds the item is hidden (or shown as "Sold Out") on:
 - every Cashier POS in the branch (item card greyed out, blocked from being added),
 - every Waiter App in the branch (item filtered out of the menu browse),
 - the Branch Manager dashboard (notification + flag on the item availability page).
- Items already in unsubmitted carts are flagged red on the cart line: `Item just went out of stock — remove or substitute`. The Cashier/Waiter must resolve before the order can be placed.
- Items already sent to kitchen on other tickets are not retroactively cancelled — the kitchen finishes existing tickets and 86 applies forward only.
- Re-stocking (un-86) requires the Branch Manager or Store Keeper to record a stock-in event (mini-GRN, transfer-in, or a manual `Restored—quantity verified` action with reason). Kitchen Staff cannot un-86 an item by themselves.

Full flow detail in §13.7.

---

## SECTION 10 — DEALS & PROMOTIONS

All v1 content retained. No changes.

---

## SECTION 11 — CUSTOMER MANAGEMENT & LOYALTY

All v1 content retained. No changes.

---

## SECTION 12 — POS TERMINAL OPERATIONS (CASHIER)

All v1 §12.1 through §12.7 retained.

### 12.8 Applying Discounts — UPDATED

All v1 content retained, plus:

- Self-approval prevention (§4.6) applies. If the Cashier is also the user logged in as the approver (e.g., shared login — prevented separately), the discount cannot proceed.
- A Branch Manager cannot apply and self-approve a discount on an order they themselves rang up at the POS.
- All manager approvals issue an **Elevation Token** per §4.7 (scope: `discount.override`).

### 12.9 Live Order Modification — UPDATED (Addition #5)

The v1 "last write wins" rule between Cashier and Waiter is **removed**. Replaced with:

> **RULE.** Every order has an integer `version` field. Every read returns the current `version`. Every write must include the version the client read. The server applies the change only if `incoming_version == server_version`; on success, `server_version` is incremented and the new version is broadcast to all subscribers (Cashier POS, Waiter App, KDS where relevant).

Conflict handling:

- If `incoming_version != server_version`, the write is **rejected** with `409 ConflictStaleVersion`. The client receives the latest order state and must show the user a conflict resolution prompt: `Another user updated this order. Review changes and resubmit.`
- The client never auto-merges conflicting writes. The user must explicitly reapply their intended change.
- Pure read subscribers (KDS, Waiter monitoring) receive live updates via the broadcast channel and never need to send versions.
- For dine-in tables that may be edited by both Cashier and Waiter, the system additionally enforces that only one user holds an **edit lock** at a time. The lock auto-releases after 60 seconds of inactivity.

Live item add/remove rules (kitchen-status-aware) from v1 are retained.

### 12.10 Holding and Resuming Orders

All v1 content retained.

### 12.11 Splitting Bills

All v1 content retained.

### 12.12 Payment Collection Flow — UPDATED

All v1 6 steps retained. The total computation explicitly follows the order in §1.2.1 (discount-then-tax). For split payments, the Cashier records each tender component (method, amount, reference) separately; the system enforces `sum(tenders) == grand_total` (within rounding tolerance of ±0.50 PKR for cash).

### 12.13 Refund Workflow — UPDATED (Additions #2 and #8)

The single v1 "refund" workflow is split into the three distinct workflows defined in §12A. This subsection now covers **only the post-payment refund** path. Pre-payment cases use Void or Cancel.

Key rules:

- **Refund-to-original-tender is enforced.** Cash payment → cash refund. Card payment → card reversal. Mobile wallet → wallet reversal. Mixed payment → refund proportionally to each tender unless the customer requests otherwise.
- **Cross-tender refunds (e.g., cash refund of a card-paid order) are blocked by default.** Override requires:
 1. an explicit reason in a structured taxonomy (`Customer dispute`, `Card terminal failed`, `Branch reconciliation`, `Other — with note`),
 2. **dual-manager approval**: two distinct manager-tier elevations from two different accounts (Branch Manager + Owner, or two Branch Managers if multiple are assigned to the branch). Self-approval prevention applies; the same human cannot approve twice.
 3. an Auditor-priority flag automatically attached to the refund record.
- Partial refunds: tax is recalculated on the refunded portion using the same discount-then-tax logic, and the proportional tax amount is included in the refund.
- Stock reversal rules from v1 retained: pre-kitchen → stock returns; post-kitchen → no stock reversal, optional wastage entry.
- The refund permanent log records: original tender breakdown, refund tender breakdown, dual-approver IDs (if applicable), reason code, free-text note, and Auditor flag.

### 12.14 Order Inquiry Panel

All v1 content retained.

### 12.15 Cashier Shift Close

All v1 content retained. Shift close is **distinct from EOD / Z-Report** — see §20.

---

## SECTION 12A — VOID, CANCEL, REFUND (NEW — Addition #2)

Three separate workflows, never to be conflated.

### 12A.1 Void

- **Definition:** removing the entire order **before any kitchen ticket has been sent** (i.e., before "Place Order" / "Send to Kitchen" was clicked).
- **Financial impact:** zero. No payment was taken.
- **Stock impact:** zero. No deduction occurred.
- **Actor:** Cashier or Waiter on their own in-progress order.
- **Approval:** none required if the order is the user's own active draft. Voiding another user's draft requires a Branch Manager elevation.
- **Audit:** logged with actor, items in the void, reason (free text optional), timestamp.
- **Receipt:** no receipt printed.

### 12A.2 Cancel

- **Definition:** terminating an order **after kitchen tickets were sent but before payment was collected**.
- **Financial impact:** zero on the customer (no payment taken) but possible cost impact (kitchen may have already produced food).
- **Stock impact:** depends on item-level kitchen status at moment of cancel —
 - any item still `PENDING` → stock is **reversed** (returned).
 - any item `PREPARING`, `READY`, or `SERVED` → **no stock reversal**; the system optionally creates a wastage entry of type `COOKING ERROR` or `OVERPRODUCTION` depending on cancellation reason.
- **Actor:** Cashier or Waiter initiates; Branch Manager elevation required (`order.cancel`).
- **Audit:** logged with actor, approver, per-item kitchen status at time of cancel, stock reversal decision per item, reason (structured taxonomy: `Customer left`, `Long wait`, `Item unavailable`, `Operational error`, `Other`).
- **Receipt:** no customer receipt; an internal cancellation slip prints to the cashier station.

### 12A.3 Refund

- **Definition:** reversing all or part of an **already-paid** order (see §12.13).
- **Financial impact:** money returned to the customer.
- **Stock impact:** never reversed (food was paid for and presumed produced/served). Optional wastage entry only when food was returned uneaten and verified.
- **Actor & approval:** initiated by Cashier; manager elevation required; cross-tender refund requires dual-manager elevation (§12.13).
- **Audit:** full record per §12.13.
- **Receipt:** "Refund Receipt" printed with `DUPLICATE` watermark behavior governed by §20.5 reprint rules.

### 12A.4 Decision Matrix

| Situation | Use |
|---|---|
| Customer changed mind before order was sent to kitchen | **Void** |
| Customer walked out after food was sent to kitchen, before paying | **Cancel** |
| Customer paid, then complained about food quality | **Refund** |
| Cashier rang up wrong item, kitchen hasn't started | **Void** then re-ring |
| Kitchen burnt the food, customer hasn't paid | **Cancel** + wastage entry (`COOKING ERROR`) |
| Card declined after "Place Order" was already pressed | **Cancel** + retry payment |
| Duplicate order accidentally placed twice | **Cancel** the duplicate (manager approval) |

---

## SECTION 12B — CASH DRAWER OPERATIONS (NEW — Addition #6)

Day-to-day cash handling beyond opening and closing the shift.

### 12B.1 Pay-In (Cash Drop In)

- Used when the Branch Manager hands additional change/float into the drawer mid-shift.
- Cashier opens **Cash Drawer Operations → Pay-In**, enters amount, source (`Manager Float`, `Bank Withdrawal`, `Other`), reference note.
- Branch Manager elevation required (scope: `cash.payin`).
- Drawer opens, Cashier adds physical cash, confirms.
- Logged with actor, approver, amount, reason, timestamp. The expected-cash calculation at shift close adds this amount.

### 12B.2 Pay-Out (Cash Drop Out)

- Used for legitimate operational cash payments out of the drawer: petty supplier purchases, rider COD float, refund of failed delivery COD, etc.
- Cashier opens **Cash Drawer Operations → Pay-Out**, enters amount, recipient name, category (`Petty Cash`, `Supplier Cash Payment`, `Rider Float`, `Refund`, `Other`), reference note, optional photo of receipt.
- Branch Manager elevation required (scope: `cash.payout`).
- Logged with actor, approver, amount, recipient, category, timestamp. Subtracted from expected cash at shift close.

### 12B.3 Float Drop (Mid-Shift Drop to Safe)

- Used to remove excess cash from the drawer to a safe during heavy cash days, reducing risk.
- Cashier opens **Cash Drawer Operations → Float Drop**, enters amount, drop bag/envelope number.
- Branch Manager elevation required (scope: `cash.floatdrop`).
- Two-person count: the Cashier counts; the Branch Manager (or another Cashier as witness) confirms the count on the screen.
- Logged with actor, approver, witness, amount, bag number, timestamp.
- The dropped amount is moved from the Drawer balance to the Branch Safe balance (a virtual ledger). Expected-cash at shift close subtracts it.

### 12B.4 No-Sale (Drawer Open Without a Transaction)

Retained from v1 but with explicit rate-limiting:

- Reason required from a structured list: `Make change`, `Customer requested coin exchange`, `Receipt re-load`, `Other`.
- Manager elevation required if same Cashier triggers no-sale more than 3 times in a single shift.
- Pattern alert to Owner if any single Cashier exceeds 5 no-sale events per shift on average over a 7-day window.

### 12B.5 Blind Cash Close (Replaces Default Shift Close UX)

> **RULE.** Cashier shift close is **blind** by default. The Cashier counts the drawer and enters the actual cash amount **without** seeing the system's expected amount. Variance is computed and shown only to the Branch Manager on the manager dashboard.
>
> If the Owner explicitly disables blind close (per branch), the v1 behavior (Cashier sees expected) applies — but blind close is the recommended default.

### 12B.6 Cash Drawer Reports

- Drawer Movement Report — per shift, all pay-ins, pay-outs, float drops, no-sales with timestamps and approvers.
- Drop Reconciliation Report — daily, all float drops vs. safe deposits.

---

## SECTION 13 — KITCHEN WORKFLOW & KDS OPERATIONS

All v1 §13.1 through §13.6 retained. Two new subsections added.

### 13.7 Real-Time Item 86 (Out of Stock) from Kitchen (NEW — Addition #4 detail)

- The KDS for each station shows a per-item action: **"Mark Out of Stock"** (86).
- Triggered at the menu-item level (not at a specific ticket level): pressing 86 on "Chicken Tikka Pizza" applies to all future tickets of that item until it is restocked.
- The 86 event publishes immediately to the branch event bus. Subscribers update within 2 seconds:
 - **POS:** item card greyed; tooltip shows `86 by Kitchen at HH:MM`. Clicking is blocked.
 - **Waiter App:** item filtered from the menu browse; existing carts show red conflict on the affected line.
 - **Branch Manager dashboard:** notification + entry in the Item Availability log.
 - **Aggregator integration (§21):** if integration is active, the item is auto-marked unavailable on Foodpanda/Careem (or queued for manual update if integration is manual).
- The 86 record stores: item, station, kitchen staff actor, timestamp, branch.
- An item that has been 86'd cannot be un-86'd by Kitchen Staff. Restocking authority lies with Store Keeper or Branch Manager who must record a stock-in event (or explicit `Restored — verified` action with reason).
- If multiple stations could prepare the same item (rare, but allowed), 86 only applies when **all** routing stations have 86'd it. Partial 86 raises a notification to Branch Manager.

### 13.8 Kitchen Production vs. Sales Reconciliation (NOTE)

Not one of the 14 approved additions, but flagged in §23. The hooks are present (KDS bump events are logged), allowing a future report to compare bumped item counts against POS-rung item counts.

---

## SECTION 14 — WAITER APP OPERATIONS

All v1 §14.1 through §14.5 retained.

### 14.6 Cashier + Waiter Coordination on the Same Order — UPDATED (Addition #5)

The v1 phrase "the last write wins—simultaneous edits are serialized with a timestamp" is **removed**. Replaced with the optimistic-locking + edit-lock model from §12.9. Behavioral summary on the Waiter App:

- When the Waiter opens an order that the Cashier already has open in edit mode, the Waiter sees the order in **read-only** mode with a banner: `Cashier <Name> is editing this order. Lock expires in <SS> seconds.`
- The Waiter can request edit by tapping `Take Over Edit`. The Cashier sees a prompt: `Waiter <Name> wants to edit. Release lock? [Release / Keep]`. If Cashier doesn't release within 10 seconds, the system follows the Cashier's last action; if no Cashier activity for 60 seconds, the lock auto-releases to the Waiter.
- All writes carry a version per §12.9.

---

## SECTION 15 — RIDER APP & DELIVERY OPERATIONS

All v1 content retained. No changes.

---

## SECTION 16 — ACCOUNTANT OPERATIONS

All v1 content retained. No changes.

---

## SECTION 17 — AUDITOR OPERATIONS

All v1 content retained. The Auditor automatically receives priority flags on:

- Cross-tender refunds (§12.13).
- Self-approval-attempt failures (§4.6).
- Negative-stock events (§7.8).
- IN_TRANSIT discrepancies marked DISPUTED (§7.6).
- Aggregator order ingestion exceptions (§21).
- 86 events that occur more than N times per item per week (configurable, default 3).

---

## SECTION 18 — REPORTING FRAMEWORK

All v1 §18.1 and §18.2 retained. Additional report rows added:

| Report | Access | Detail |
|---|---|---|
| **In-Transit Stock Report** | Owner, BM (sending or receiving), Store Keeper, Auditor | Per active transfer |
| **Cash Drawer Movement Report** | Owner, BM, Cashier (own shift), Auditor | All pay-ins, pay-outs, float drops, no-sales |
| **Daily Z-Report (EOD)** | Owner, BM, Accountant, Auditor | See §20 |
| **Item 86 History** | Owner, BM, Auditor | Per item, per station, per day |
| **Aggregator Reconciliation Report** | Owner, BM, Accountant, Auditor | See §21 |
| **Cross-Tender Refund Report** | Owner, Auditor | Every refund where refund tender ≠ original tender |
| **Order Version Conflict Log** | Owner, BM, Auditor | Stale-version write rejections by user, terminal, time |

Additional mandatory audit events appended to §18.2:

- Void executed (actor, order draft, items, reason, timestamp).
- Cancel executed (actor, approver, per-item kitchen status, stock reversal decisions, reason, timestamp).
- Cross-tender refund executed (actor, two approvers, original tender, refund tender, reason code, timestamp).
- Pay-in / Pay-out / Float Drop / No-sale (actor, approver, amount, category, timestamp).
- 86 event triggered (actor, item, station, timestamp).
- 86 event reverted / restocked (actor, item, basis — GRN / transfer / manual, timestamp).
- Manager elevation token issued and consumed (issuer, terminal, session, scope, TTL, actions, timestamp).
- Self-approval blocked (actor, action attempted, target record, timestamp).
- Stock dispatch / receipt / discrepancy resolution for inter-branch transfer.
- Aggregator order ingested (§21).
- Daily Z-Report generated and signed off (§20).

---

## SECTION 19 — OFFLINE MODE OPERATIONS

All v1 §19.1, §19.4 retained.

### 19.2 POS Offline Mode Behavior — UPDATED (Addition #9)

All v1 content retained, with the following additional rule:

> **RULE.** Offline order IDs follow the format **`OFF-<BranchCode>-<TerminalId>-<UUIDv4>`**. Example: `OFF-DHA01-T03-7c4a1f9b-2e3d-4f8c-9a17-5b2e8c4d1a90`.
>
> - `BranchCode` is the unique branch identifier set during branch creation.
> - `TerminalId` is the unique terminal identifier set during device configuration; it must be unique within the branch.
> - `UUIDv4` is generated locally with a cryptographically strong RNG.
>
> This guarantees collision-free order IDs even when N terminals at one branch operate offline simultaneously. After sync, a sequential server-side order ID is assigned, and the offline ID is stored permanently as `local_order_id` on the order record for traceability.

### 19.3 Offline Data Sync on Reconnection — UPDATED

All v1 6 steps retained, with these clarifications:

- During Step 4 (Inventory Deduction Applied), deductions are applied **in offline timestamp order** to keep WAC computation deterministic.
- During Step 3 (Conflict Resolution), each offline order is checked against: deactivated menu items, deactivated deals, version conflicts on edited orders. Conflicting offline orders are still **persisted** — the Branch Manager resolves whether to keep, refund, or correct.
- Offline-created loyalty events are queued and applied after sync; if the customer profile has been merged or modified server-side, the event is flagged for BM review rather than auto-applied.

---

## SECTION 20 — END-OF-DAY (EOD) / Z-REPORT (NEW — Addition #7)

Distinct from the Cashier shift close in §12.15 and §12B.5. EOD is a branch-level daily closing process.

### 20.1 Definitions

- **Shift Close (X-Report):** per Cashier per shift. Reconciles the drawer for that Cashier. Does not close the day.
- **EOD (Z-Report):** per Branch per business day. Closes the day's books, locks the day's transactions for normal edits, and produces the official daily summary.

### 20.2 EOD Trigger

- EOD is initiated by the Branch Manager from the management dashboard at end of trading hours, or auto-triggered at a configured cutoff time (default: 03:00 local) for branches that operate past midnight.
- Prerequisite: every Cashier shift opened during the business day must be closed (X-Report submitted). EOD blocks if any shift is still open and shows the offending Cashier names.
- Aggregator orders with status `Pending Manual Ingestion` (§21) must be either ingested or explicitly deferred with a reason.
- All wastage entries pending approval must be resolved or explicitly deferred.

### 20.3 EOD Process

| Step | Action |
|---|---|
| 1 | BM clicks **Run EOD** on the dashboard. |
| 2 | System verifies prerequisites; lists any blockers. |
| 3 | System computes Day Totals: gross sales, discounts, taxes, service charges, delivery charges, refunds, voids, cancels, by tender, by order type, by station. |
| 4 | System computes Cash Reconciliation: opening floats + cash sales + pay-ins − cash refunds − pay-outs − float drops = expected cash on hand vs. actual safe count entered by BM. |
| 5 | System computes Inventory Day Movement: opening on-hand + GRNs + transfers-in − transfers-out − sales deductions − wastage = closing on-hand. Items with unexplained variance > threshold are flagged. |
| 6 | BM reviews the Z-Report; can add a sign-off note. |
| 7 | BM clicks **Sign Off Z-Report**. The day is now **closed**. |
| 8 | After sign-off: any further edits to the day's transactions require an Owner-level reopen, which is itself audit-logged with reason. |

### 20.4 Z-Report Contents

- Branch, business date, sign-off actor, sign-off timestamp.
- Sales: gross subtotal, total discount, taxable, total tax, service, delivery, **net sales**, **grand total**.
- Counts: total orders by type, total covers (dine-in), total deliveries, total cancels, total voids, total refunds.
- Tender breakdown: cash, card, mobile wallet (each), voucher, loyalty redemption, online prepaid.
- Cash reconciliation block (per §20.3 Step 4).
- Inventory movement summary (per §20.3 Step 5).
- Top 10 items sold; bottom 10 items sold.
- Refund details: count, total amount, cross-tender count.
- Aggregator summary (§21).
- Staff attendance summary for the day.

### 20.5 Receipt Reprint Policy (Tied to EOD)

- Any reprint of a customer receipt prints with a visible `DUPLICATE` watermark and the original transaction reference.
- After EOD sign-off, reprints of that day's receipts continue to be allowed with the watermark; only the underlying record is locked.
- Every reprint is audit-logged (actor, original order, terminal, timestamp).

---

## SECTION 21 — AGGREGATOR ORDER INGESTION (NEW — Addition #10)

Foodpanda and Careem (and similar) account for a substantial share of Pakistani QSR revenue. The system must, at minimum, support **manual ingestion** so these orders are inside the system for inventory deduction, kitchen routing, and reporting.

### 21.1 Modes of Operation

| Mode | Description | Applicability |
|---|---|---|
| **Manual Ingestion** | Cashier or BM enters aggregator orders into the POS as a new order type. | All branches. Default. |
| **Semi-Integrated** | Aggregator tablet (foreign device) shows the order; staff transcribes via a guided form that auto-fills aggregator-known fields. | Future scope. |
| **Fully Integrated** | API integration with aggregator. Orders flow into POS automatically. | Future scope. |

The v2 specification covers Manual Ingestion fully and leaves hooks (status fields, aggregator IDs, commission rates) for later integration without schema migration.

### 21.2 Aggregator Configuration (Owner)

- Owner registers each aggregator: **Aggregator Name** (Foodpanda / Careem / Other), **Commission Rate** (%), **Settlement Cycle** (e.g., weekly), **Tax Treatment** (taxable on gross or net of commission — Owner declares per Pakistani jurisdiction).
- Per branch: enable/disable each aggregator.
- Per menu item: optional aggregator-specific price override (aggregator menus often run higher prices to absorb commission).

### 21.3 New Order Type: "Aggregator"

In the POS Order Type selector, alongside Dine-In / Takeaway / Delivery, a new option appears: **Aggregator**.

Fields when Aggregator is selected:

- Aggregator Name (dropdown of configured aggregators).
- Aggregator Order ID (mandatory; staff types from the aggregator tablet/printout).
- Customer Name (from aggregator).
- Customer Phone (optional; some aggregators mask this).
- Order Channel: `Aggregator-Delivery` (rider provided by aggregator) or `Aggregator-Pickup` (customer or aggregator rider picks up).
- Pre-Paid: yes/no (almost always yes for aggregator orders).
- COD Amount (zero if pre-paid).
- Items: entered as normal POS items. Aggregator-specific prices apply if configured.
- No table assignment.
- Rider assignment is **disabled** (aggregator handles delivery).

### 21.4 Workflow

1. Aggregator order is received on the aggregator's own tablet.
2. Cashier (or BM) opens the POS, selects **Aggregator**, fills the form, adds items, places the order.
3. Kitchen tickets route normally.
4. Inventory deducts normally (recipe-driven).
5. Order is marked PAID at creation (since pre-paid).
6. When the aggregator rider arrives, Cashier marks `Picked Up by Aggregator`.
7. EOD reconciliation: gross aggregator revenue, commission accrual (computed but not paid), net expected settlement.

### 21.5 Reconciliation

- **Aggregator Reconciliation Report** (Accountant + Owner): per aggregator, per date range — total orders, gross revenue, commission, expected settlement, actual settlement received (entered by Accountant when payout arrives), variance.
- Discrepancies > configured threshold trigger an Auditor flag.

### 21.6 Edge Cases

- **Item 86 propagation:** when Kitchen 86s an item (§13.7), the system flags the item for manual update on each active aggregator's portal. (Auto-update is future scope when integration is added.) The Branch Manager dashboard shows a checklist: `Item X 86'd — update on Foodpanda? [Done] [Skip]`.
- **Aggregator cancels an order after kitchen has started:** Cashier executes a Cancel (§12A.2). Stock-impact rules apply. Wastage entry is recommended. The aggregator commission/refund is recorded by the Accountant from the aggregator's settlement report.
- **Late ingestion (order received but POS down / Aggregator down):** Cashier creates the order with the actual aggregator timestamp. EOD blocker (§20.2) prevents day close until all known aggregator orders are either ingested or explicitly deferred.

---

## SECTION 22 — ROLES-GROUNDING MATRIX (NEW)

This section verifies that every workflow in this v2 guide is consistent with `qsr_roles_access_control.md`.

### 22.1 Permission × Role Matrix (Selected Critical Permissions)

Legend: ● = can perform, ○ = can perform with elevation/approval, — = cannot perform.

| Permission Key | Owner | Branch Mgr | Cashier | Waiter | Kitchen | Rider | Store Keeper | Accountant | Auditor |
|---|---|---|---|---|---|---|---|---|---|
| `order.create.dinein` | — | ● | ● | ● | — | — | — | — | — |
| `order.create.takeaway` | — | ● | ● | — | — | — | — | — | — |
| `order.create.delivery` | — | ● | ● | — | — | — | — | — | — |
| `order.create.aggregator` | — | ● | ● | — | — | — | — | — | — |
| `order.void` (pre-kitchen) | ● | ● | ● (own draft) | ● (own draft) | — | — | — | — | — |
| `order.cancel` (post-kitchen, pre-payment) | ● | ● | ○ | ○ | — | — | — | — | — |
| `order.refund.same_tender` | ● | ● | ○ | — | — | — | — | — | — |
| `order.refund.cross_tender` | ● (1 of 2) | ● (1 of 2) | — | — | — | — | — | — | — |
| `discount.self_apply` | ● | ● | ● (≤ cap) | — | — | — | — | — | — |
| `discount.override` | ● | ● | — | — | — | — | — | — | — |
| `kitchen.item.86` | ● | ● | — | — | ● | — | — | — | — |
| `kitchen.item.unmark_86` (restore) | ● | ● | — | — | — | — | ● | — | — |
| `cash.payin` | ● | ● | ○ | — | — | — | — | — | — |
| `cash.payout` | ● | ● | ○ | — | — | — | — | — | — |
| `cash.floatdrop` | ● | ● | ○ | — | — | — | — | — | — |
| `eod.run` | ● | ● | — | — | — | — | — | — | — |
| `eod.reopen_day` | ● | — | — | — | — | — | — | — | — |
| `inventory.grn.create` | — | ● | — | — | — | — | ● | — | — |
| `inventory.adjustment.create` | — | ● | — | — | — | — | ● | — | — |
| `inventory.adjustment.approve` | ● | ● | — | — | — | — | — | — | — |
| `inventory.transfer.dispatch` | ● | ● | — | — | — | — | ● | — | — |
| `inventory.transfer.receive` | ● | ● | — | — | — | — | ● | — | — |
| `inventory.count.run` | ● | ● | — | — | — | — | ● | — | — |
| `wastage.entry.create` | — | ● | — | — | ● (kitchen-side) | — | ● | — | — |
| `wastage.entry.approve` | ● | ● (not own) | — | — | — | — | — | — | — |
| `recipe.create_or_edit` | ● | — | — | — | — | — | — | — | — |
| `menu.item.create_or_edit` | ● | — | — | — | — | — | — | — | — |
| `menu.item.mark_unavailable` (branch) | ● | ● | — | — | ● (via 86) | — | — | — | — |
| `report.financial.view` | ● | ● (own branch) | — | — | — | — | — | ● | ● (read) |
| `report.financial.export` | ● | ● (own branch) | — | — | — | — | — | ● | — |
| `audit.log.view` | ● | ● (own branch) | — | — | — | — | — | — | ● |
| `audit.flag.add` | — | — | — | — | — | — | — | — | ● |

The permission keys above must be implemented as discrete keys per the Roles document's **Critical System Rule 1** (no hardcoded role-name checks).

### 22.2 Grounding Notes

- **Kitchen Staff scope:** Roles doc says Kitchen Staff have zero financial visibility. The new "Mark Out of Stock" action does not expose financial data — it acts on item availability only. Compatible.
- **Rider scope:** Roles doc says Rider sees only their own deliveries. Aggregator orders are not assigned to in-house Riders, so Rider role is not affected.
- **Cashier scope:** Roles doc says Cashier cannot refund without manager approval. The cross-tender dual-approval is a strict superset of that rule. Compatible.
- **Waiter scope:** Roles doc says Waiter cannot collect payment. Aggregator order is not assigned to Waiter — it is a Cashier/BM action. Compatible.
- **Store Keeper scope:** Roles doc says Store Keeper has no POS or finance access. New permissions added (transfer dispatch/receive, restock-after-86) are inventory-scoped only. Compatible.
- **Auditor scope:** Roles doc says read-only with flag-only write. New audit events and the priority flags appended in §17 only expand what the Auditor sees, not what they can write. Compatible.
- **Owner scope:** Roles doc says one Owner per business. Cross-tender refund's "two managers" requirement uses Branch Manager + Owner, or BM + BM in branches with multiple BMs assigned; we never require two Owners. Compatible.
- **Branch isolation (Critical Rule 2):** EOD runs per branch; Z-Report data is branch-scoped; inter-branch transfers explicitly involve two branches and require Owner approval above threshold. Compatible.
- **Audit logging (Critical Rule 3):** all new actions are listed in the appended §18.2 audit events. Compatible.
- **Owner never uses POS as Cashier (Critical Rule 4):** EOD is run from the management dashboard, not the POS. Compatible.
- **Refund approval (Critical Rule 5):** strengthened, not weakened. Compatible.
- **Kitchen sees zero financial data (Critical Rule 6):** the 86 action does not show prices. Compatible.
- **Menu/recipe centralization (Critical Rule 7):** WAC, recipes, and menu CRUD remain Owner-only. Compatible.

---

## SECTION 23 — INDEPENDENT EVALUATION NOTES (NON-BINDING)

These are observations from my own review beyond the 14 approved additions. They are **not implemented** in this v2 guide; flagged here so the Owner can decide.

1. **Kitchen production vs. POS sales reconciliation.** Strong fraud defense. Hooks exist (KDS bump events are logged). A reconciliation report is straightforward to add later.
2. **Course firing / hold-and-fire.** Important if dine-in extends beyond fast-casual. Currently all items fire simultaneously per §13.6.
3. **Tip handling.** Not modeled. For Pakistani QSR/dine-in, recommend: cash tip line on receipt, card tip line where supported, daily tip pool report.
4. **Service charge.** §1.2.1 already separates service charge from tax structurally; configuration UI for it is not in scope of v2.
5. **Multi-level BOM (semi-finished items / commissary).** Real for chains producing dough, sauces centrally. Current recipe model is single-level.
6. **Batch / lot / FEFO tracking.** Important for chicken/dairy. Expiry-date is tracked per GRN; full lot tracking is not.
7. **Regional hierarchy** (Region → Cluster → Branch) for chains beyond ~15 branches.
8. **Receipt reprint watermark** is now in §20.5; full audit and rate-limit are present. Consider also requiring manager elevation for reprints of refund receipts specifically.
9. **Customer-facing display (CFD)** for transparency at the counter; nice-to-have.
10. **Dispute / chargeback workflow** for delivery and aggregator complaints.
11. **Manager phone-approval flood during rush** (raised in the original evaluation): partially mitigated by the elevation token (§4.7) which lets a BM grant a 30-minute discount-override window once instead of approving 30 times.
12. **Partial-quantity ready handling on KDS** (4 burgers ordered, 2 ready) — not in this v2; current model handles per-line readiness only, not within-line quantity readiness.

---

## END OF COMPLETE OPERATIONAL GUIDE V2

**Sections covered:**
1 Owner Configuration | 2 Branch Management | 3 Physical Layout | 4 Staff Management *(+self-approval, +elevation token)* | 5 Shift & Attendance | 6 Supplier Management | 7 Inventory *(+WAC, +in-transit, +mandatory blind count)* | 8 Wastage | 9 Menu *(+kitchen-driven 86)* | 10 Deals & Promotions | 11 Customers & Loyalty | 12 POS Operations *(+version locking, +refund-to-tender)* | **12A Void/Cancel/Refund (NEW)** | **12B Cash Drawer Operations (NEW)** | 13 Kitchen & KDS *(+real-time 86)* | 14 Waiter App *(+optimistic locking)* | 15 Rider & Delivery | 16 Accountant | 17 Auditor *(+priority flags)* | 18 Reporting *(+new reports & events)* | 19 Offline *(+order-ID format)* | **20 EOD / Z-Report (NEW)** | **21 Aggregator Ingestion (NEW)** | **22 Roles-Grounding Matrix (NEW)** | **23 Independent Evaluation Notes (NEW)**

**Read alongside:** `qsr_roles_access_control.md`.
