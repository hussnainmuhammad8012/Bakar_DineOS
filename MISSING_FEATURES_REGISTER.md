# DineOS Missing Features Register
## Grounded in QSR Roles & Access Control, Operational Guide v1+v2, and Design Guide

> **Status:** Living document — compiled after Phases 1–7 of TRANSFORMATION_PLAN.md  
> **Purpose:** Record every operational feature, role-specific screen, and design requirement from the three source-of-truth documents that is NOT yet implemented in the codebase.  
> **Scope:** Excludes Phase 8 (Aggregator) and Phase 9 (Reports Suite) of TRANSFORMATION_PLAN.md — those are tracked separately and will be implemented next. Everything else that should have been built by now is listed here.

---

## Table of Contents

1. [Role-Based Application Surfaces (Critical)](#1-role-based-application-surfaces-critical)
2. [Operational Workflows & Business Rules (High)](#2-operational-workflows--business-rules-high)
3. [POS Desktop UI/UX — Design Compliance (High)](#3-pos-desktop-uiux--design-compliance-high)
4. [Web Dashboard — Role-Specific Screens (High)](#4-web-dashboard--role-specific-screens-high)
5. [Flutter Mobile/Tablet Apps (Critical)](#5-flutter-mobiletablet-apps-critical)
6. [Kitchen Display System (KDS) (Critical)](#6-kitchen-display-system-kds-critical)
7. [Backend/API Gaps (Medium)](#7-backendapi-gaps-medium)
8. [Database Schema Gaps (Medium)](#8-database-schema-gaps-medium)
9. [Audit & Compliance Events (Medium)](#9-audit--compliance-events-medium)
10. [Design System Implementation (Medium)](#10-design-system-implementation-medium)
11. [Deferred Items from Operational Guide §23](#11-deferred-items-from-operational-guide-23)

---

## 1. Role-Based Application Surfaces (Critical)

### 1.1 Complete Role Surface Audit

| Role | Document Mandate | Current Implementation | Gap Severity |
|------|------------------|------------------------|--------------|
| **Owner / Super Admin** | Management Web Dashboard + Mobile View (QSR_Roles §1) | OwnerDashboard.tsx exists but incomplete; no mobile view | 🔴 High |
| **Branch Manager** | Management Web Dashboard + Mobile App for approvals (QSR_Roles §2) | ManagerDashboard.tsx exists but incomplete; only VoidApprovalScreen on mobile | 🔴 High |
| **Cashier** | Desktop POS Application ONLY (QSR_Roles §3) | POS desktop exists but missing many screens | 🟡 Medium |
| **Waiter / Counter Staff** | **Flutter Tablet/Mobile App** for floor operations (QSR_Roles §4) | ❌ **ZERO implementation** — no Waiter App exists | 🔴 Critical |
| **Kitchen Staff** | **Kitchen Display Screen (KDS)** — dedicated display device (QSR_Roles §5) | kds-desktop app exists but not fully operational | 🟡 Medium |
| **Rider / Delivery Staff** | **Dedicated Rider Mobile App (Flutter)** (QSR_Roles §6) | ❌ **ZERO implementation** — no Rider App exists | 🔴 Critical |
| **Inventory / Store Keeper** | Management Web Dashboard (inventory module only) or simplified inventory interface (QSR_Roles §7) | ❌ No dedicated Store Keeper UI | 🔴 High |
| **Accountant** | Management Web Dashboard (finance module) (QSR_Roles §8) | AccountantDashboard.tsx skeleton only | 🟡 Medium |
| **Auditor** | Read-only global view of all logs (QSR_Roles §9) | ❌ No Auditor interface exists | 🔴 High |

### 1.2 Missing Role-Specific Screens by Application

#### Web Dashboard (`apps/web-dashboard`)
- [ ] **Owner Global Settings** — Business registration, brand setup, global tax/deal configuration (§1.1–1.9)
- [ ] **Owner Branch Management** — Create/disable branches, operating hours, branch-specific tax rules (§2)
- [ ] **Owner Menu Centralization** — Global menu CRUD, category management, item-to-branch assignment (§9.1–9.7)
- [ ] **Owner Recipe (BOM) Builder** — Link menu items to raw ingredients with precise quantities (§1, QSR_Roles §1)
- [ ] **Owner Deal & Promotion Control** — Time-based, branch-specific, platform-specific deals (§10)
- [ ] **Owner Device/Printer Configuration** — Printer station mapping, KDS screen assignment (§1, QSR_Roles §1)
- [ ] **Manager Staff Management** — Add cashiers, waiters, kitchen staff, riders per branch (QSR_Roles §2)
- [ ] **Manager Shift Scheduling** — Define shift windows, assign staff, track attendance, overtime (§5)
- [ ] **Manager Floor Layout Editor** — Create/edit floors, halls, tables, kitchen stations (§3)
- [ ] **Manager Table Operations** — Disable/enable tables, force-close occupied tables (QSR_Roles §2)
- [ ] **Manager Menu Availability** — Mark items out-of-stock for branch, activate/deactivate deals (§9.8)
- [ ] **Manager Refund Approval Panel** — Review and approve refunds exceeding cashier authority (§12.13)
- [ ] **Manager Cash Adjustment Review** — Review drawer shortage/overage at shift close (§12B)
- [ ] **Manager Wastage Approval** — Approve wastage entries recorded by store keeper or kitchen (§8.3)
- [ ] **Manager Stock Transfer Request** — Request inter-branch transfers (§7.6)
- [ ] **Manager Kitchen Monitor** — View KDS queue status across stations (QSR_Roles §2)
- [ ] **Manager Rider Performance** — Delivery times, rider assignment (QSR_Roles §2)
- [ ] **Store Keeper Inventory Module** — Raw material list, GRN entry, stock counts, wastage logging (§7)
- [ ] **Store Keeper Supplier Management** — Supplier contact info, lead times, credit terms (§6)
- [ ] **Store Keeper Low Stock Alerts** — Alert review and reorder request generation (§7.10)
- [ ] **Store Keeper Inter-Branch Transfer Receipt** — Receive and log incoming transfers (§7.6)
- [ ] **Store Keeper Expiry Date Tracker** — Track approaching expiry, flag items (§7)
- [ ] **Accountant Financial Reports** — Revenue reports, expense records, supplier payments (§16)
- [ ] **Accountant Tax Reports** — FBR/PRA tax collection per period, export functionality (§16)
- [ ] **Accountant Salary Disbursement Log** — Record external salary payments (§16)
- [ ] **Accountant Refund Impact View** — Financial impact of refunds across branches (§16)
- [ ] **Auditor Global Read-Only View** — All transaction logs, audit trails, refund records (§17)
- [ ] **Auditor Discount Inspection** — Who gave what discount, manager approval status (§17)
- [ ] **Auditor Staff Activity Log** — Login times, actions per session across all branches (§17)
- [ ] **Auditor Priority Flags Dashboard** — Cross-tender refunds, self-approval failures, negative stock (§17)

#### POS Desktop (`apps/pos-desktop`)
- [ ] **Exact Three-Column Layout** — Left (order workspace), Center/Right (catalog), per DESIGN_GUIDE §6
- [ ] **Header Bar** — Brand mark, global search (Ctrl+K), Table View, Order Inquiry, theme toggle (§6.1)
- [ ] **Left Column — Order Workspace** — Order List | Customer tabs, order type segmented control, table selector, line items table with steppers, notes, summary, discount input, tax line, total bill in `success` color, PLACE ORDER CTA (§6.2)
- [ ] **Table Status Summary Cards** — Available (green), Occupied (amber), Unpaid (red), Reserved (blue) (§6.2)
- [ ] **Center/Right — Catalog Grid** — Quick items chips, category tabs, product grid with size toggles S/M/L/XL (§6.3)
- [ ] **Footer Status Bar** — Date, time, Shift label, Cashier name, Total Bills count, Online indicator (§6.4)
- [ ] **Table Inquiry Modal** — Search by table number, floor sections, table cards with status color (§7.1)
- [ ] **Order Inquiry Modal** — Filters row, date range, order type, status badges, columns (§7.2)
- [ ] **Order Inquiry Filters (Advanced)** — From/To date, status, table, customer, min/max amount (§7.3)
- [ ] **Order Details Modal** — Print button, order info + items two-column layout, total in `success` (§7.4)
- [ ] **Theme Toggle** — Light/dark mode switch with persistent preference (DESIGN_GUIDE §3)
- [ ] **Cash Drawer Operations Screen** — Pay-In, Pay-Out, Float Drop, No-Sale with manager elevation (§12B)
- [ ] **Blind Cash Close** — Cashier counts drawer without seeing expected amount (§12B.5)
- [ ] **Cashier Shift Close (X-Report)** — Count drawer, submit actual, compute variance (§12.15)
- [ ] **Split Bill Interface** — Multiple tender components, enforce `sum(tenders) == grand_total` (§12.11)
- [ ] **Hold/Resume Orders** — Park orders, resume with reason (§12.10)
- [ ] **Discount Application with Cap** — Configurable max discount %, manager elevation beyond cap (§12.8)
- [ ] **Void Workflow** — Pre-kitchen order removal with reason (§12A.1)
- [ ] **Cancel Workflow** — Post-kitchen, pre-payment termination with per-item stock reversal (§12A.2)
- [ ] **Refund Workflow** — Post-payment refund with original-tender enforcement (§12.13)
- [ ] **Cross-Tender Refund Block** — Block + require dual-manager approval for cross-tender refunds (§12.13)
- [ ] **Manager PIN Override Panel** — Request elevation token for discount, refund, void, item removal (§4.7)
- [ ] **Order Version Conflict Prompt** — `Another user updated this order. Review changes and resubmit.` (§12.9)
- [ ] **Edit Lock Banner** — Show who is editing, lock expiry countdown, takeover request (§12.9)
- [ ] **Offline Mode Visual Indicator** — Amber banner, non-dismissable, sync status (§19)
- [ ] **Aggregator Order Entry Form** — Aggregator type, order ID, customer info, channel, pre-paid/COD (§21)
- [ ] **Receipt Print with PKR Formatting** — Pakistani currency grouping, thermal printer support (§1.2.1)
- [ ] **Duplicate Receipt Watermark** — `DUPLICATE` watermark on reprints (§20.5)

#### Flutter Mobile/Tablet (`apps/mobile`)
- [ ] **Waiter App — Floor Map View** — All tables with status colors (Available/Occupied/Reserved/Cleaning/Waiting for Payment) (§14, QSR_Roles §4)
- [ ] **Waiter App — Table Seating** — Tap table → seat customers → mark Occupied → log customer count (§14)
- [ ] **Waiter App — Order Creation** — Add items, modifiers, add-ons, customer notes linked to table (§14)
- [ ] **Waiter App — Send to Kitchen** — Route items to correct kitchen station (§14)
- [ ] **Waiter App — Kitchen Status Monitor** — Per-item status: Pending/Preparing/Ready/Served (§14)
- [ ] **Waiter App — Table Transfer** — Move order from one table to another (§14)
- [ ] **Waiter App — Table Merge** — Combine two tables into one order (§14)
- [ ] **Waiter App — Bill Request** — Notify cashier that table is ready to pay (§14)
- [ ] **Waiter App — Bill Split** — Split table into separate bills for cashier payment (§14)
- [ ] **Waiter App — Cleaning Requested** — Mark table for cleaning staff (§14)
- [ ] **Waiter App — Read-Only Mode Banner** — When cashier has edit lock (§14.6)
- [ ] **Waiter App — Take Over Edit** — Request edit lock from cashier (§14.6)
- [ ] **Waiter App — Real-Time Item 86 Alert** — Item greyed/filtered when kitchen marks out-of-stock (§13.7)
- [ ] **Waiter App — Cart Conflict Warning** — `Item just went out of stock — remove or substitute` (§13.7)
- [ ] **Manager Mobile — Active Orders View** — Branch-scoped, real-time updates (QSR_Roles §2)
- [ ] **Manager Mobile — Staff On Shift** — Who is clocked in, since when (QSR_Roles §2)
- [ ] **Manager Mobile — KPI Cards** — Revenue today, order count, voids, cash variance (QSR_Roles §2)
- [ ] **Manager Mobile — Approval Queue** — Discounts, refunds, voids, wastage awaiting approval (QSR_Roles §2)
- [ ] **Manager Mobile — EOD Trigger** — Initiate End-of-Day from mobile (§20.2)
- [ ] **Manager Mobile — Item 86 History** — Which items went out of stock, when, by which station (§13.7)
- [ ] **Manager Mobile — Low Stock Alerts** — Push notifications for inventory below reorder level (§7.10)
- [ ] **Owner Mobile — Multi-Branch Overview** — All branches status, aggregate revenue (QSR_Roles §1)
- [ ] **Owner Mobile — Audit Log Viewer** — Read-only, global scope, searchable (QSR_Roles §1)
- [ ] **Owner Mobile — Financial Summary** — Branch-wise P&L, expenses, tax liabilities (QSR_Roles §1)
- [ ] **Rider App — Assigned Orders List** — Only their own deliveries (QSR_Roles §6)
- [ ] **Rider App — Order Details** — Customer name, address, phone, order summary, COD amount (§15)
- [ ] **Rider App — Delivery Status Updates** — Assigned → Accepted → Picked Up → On Route → Delivered/Failed (§15)
- [ ] **Rider App — COD Collection Log** — Cash amount collected from customer (§15)
- [ ] **Rider App — Failed Delivery** — Reason logging, returned status (§15)
- [ ] **Rider App — Customer Call Button** — Direct dial from app (§15)

#### Kitchen Display System (`apps/kds-desktop`)
- [ ] **Per-Station Ticket Queue** — Only items routed to assigned station (QSR_Roles §5)
- [ ] **Item Status Updates** — Pending → Preparing → Ready → Served (§13)
- [ ] **Elapsed Preparation Time** — Timer per ticket for queue prioritization (§13)
- [ ] **Special Notes Display** — `no mayo`, `extra spicy`, `allergy: nuts` (§13)
- [ ] **Mark Out of Stock (86)** — Per-item 86 button, propagates to POS and Waiter App in 2 seconds (§13.7)
- [ ] **Kitchen Printer Parallel** — Thermal printer backup at each station (§13)
- [ ] **Partial 86 Notification** — When not all stations have 86'd same item (§13.7)
- [ ] **Kitchen Production vs Sales Reconciliation Hook** — Logged for future report (§13.8)

---

## 2. Operational Workflows & Business Rules (High)

### 2.1 Core Business Rules Not Yet Enforced

| Rule | Source Document | Current Status | Implementation Required |
|------|-----------------|----------------|------------------------|
| **Tax calculation order = Discount-then-Tax** | §1.2.1 | Partial | Verify all order total calculations follow the 10-step formula |
| **Self-approval prevention at API layer** | §4.6, QSR_Roles | Missing | Middleware to block actor == approver on all approval endpoints |
| **Manager Elevation Token (TTL-based)** | §4.7 | Missing | Token table, issuance API, validation middleware, TTL enforcement |
| **Blind stock count (system qty hidden)** | §7.9 | Missing | Count entry screen must NOT show system quantity; reveal only at variance review |
| **Refund-to-original-tender enforcement** | §12.13 | Missing | Payment method matching on refund; block cross-tender by default |
| **Cross-tender refund dual-manager approval** | §12.13 | Missing | Two distinct manager-tier elevations required |
| **Edit lock on dine-in orders** | §12.9 | Missing | Lock table, 60s auto-release, takeover protocol |
| **Order version optimistic locking** | §12.9 | Partial | Verify version field exists and is checked on all writes |
| **No-sale rate limiting** | §12B.4 | Missing | >3 per shift requires elevation; >5 avg over 7 days alerts Owner |
| **EOD prerequisite checks** | §20.2 | Missing | All shifts closed, all aggregator orders ingested or deferred |
| **EOD transaction locking** | §20.3 | Missing | Post-sign-off edits require Owner-level reopen |
| **Receipt reprint audit** | §20.5 | Missing | Every reprint logged with actor, terminal, timestamp |
| **Item 86 real-time propagation** | §13.7 | Missing | Event bus publish to POS, Waiter App, Branch Manager within 2 seconds |
| **Un-86 authority restriction** | §13.7 | Missing | Only Store Keeper or Branch Manager can un-86; Kitchen Staff cannot |
| **Offline order ID format enforcement** | §19.2 | Partial | POS must generate `OFF-<BranchCode>-<TerminalId>-<UUIDv4>` |
| **WAC snapshot on every stock transaction** | §7.12 | Partial | Verify all movements store WAC used at transaction time |
| **Currency precision PKR rounding** | §1.2.1 | Missing | Round to nearest integer rupee at grand_total only |

### 2.2 Workflow Gaps

#### Void / Cancel / Refund Separation (§12A)
- [ ] **Void workflow** — Pre-kitchen, zero financial/stock impact, no approval for own draft
- [ ] **Cancel workflow** — Post-kitchen pre-payment, per-item stock reversal based on kitchen status
- [ ] **Refund workflow** — Post-payment, original-tender enforcement, stock never reversed
- [ ] **Decision matrix UI** — Guide cashier to correct action based on situation (§12A.4)
- [ ] **Cancellation reason taxonomy** — `Customer left`, `Long wait`, `Item unavailable`, `Operational error`, `Other`
- [ ] **Refund reason taxonomy** — `Customer dispute`, `Card terminal failed`, `Branch reconciliation`, `Other`

#### Cash Drawer Operations (§12B)
- [ ] **Pay-In workflow** — Amount, source (`Manager Float`, `Bank Withdrawal`, `Other`), manager elevation
- [ ] **Pay-Out workflow** — Amount, recipient, category (`Petty Cash`, `Supplier Cash Payment`, `Rider Float`, `Refund`, `Other`), photo receipt
- [ ] **Float Drop workflow** — Amount, bag/envelope number, two-person count confirmation
- [ ] **No-Sale workflow** — Reason required, rate-limiting, pattern alerts
- [ ] **Drawer Movement Report** — Per shift: all pay-ins, pay-outs, float drops, no-sales
- [ ] **Drop Reconciliation Report** — Daily float drops vs safe deposits with variance

#### End-of-Day / Z-Report (§20)
- [ ] **EOD trigger** — BM-initiated or auto-triggered at 03:00 for late branches
- [ ] **Prerequisite checker** — All shifts closed, aggregator orders ingested/deferred
- [ ] **Day totals computation** — Gross sales, discounts, taxes, by tender, by order type
- [ ] **Cash reconciliation block** — Opening + sales + pay-ins − refunds − pay-outs − drops = expected
- [ ] **Inventory day movement** — Opening + GRNs + transfers-in − transfers-out − sales − wastage = closing
- [ ] **Z-Report contents** — All 12 required sections per §20.4
- [ ] **Sign-off with note** — BM review and signature
- [ ] **Day reopen** — Owner-level only, audit-logged with reason
- [ ] **Z-Report history** — Past Z-reports with sign-off status

---

## 3. POS Desktop UI/UX — Design Compliance (High)

### 3.1 Layout Structure Gaps (DESIGN_GUIDE.md §6)
- [ ] **Three-column grid** — Left (order), Center (catalog) is not fully implemented
- [ ] **Header with global search** — Search by item name or code with Ctrl+K shortcut
- [ ] **Theme toggle** — Moon/sun icon in header, persists preference
- [ ] **Footer status bar** — Date, time, shift, cashier, bill count, online indicator
- [ ] **Card-based product grid** — Item name, size toggles S/M/L/XL, price per DESIGN_GUIDE §6.3
- [ ] **Table status cards** — Four compact stat cards (Available, Occupied, Unpaid, Reserved)

### 3.2 Color Token Compliance (DESIGN_GUIDE.md §3)
- [ ] **Light theme tokens** — primary `#1A73E8`, success `#28A745`, warning `#FFC107`, danger `#DC3545`, background `#F8F9FA`, surface `#FFFFFF`
- [ ] **Dark theme tokens** — primary `#3B82F6`, success `#22C55E`, warning `#F59E0B`, danger `#EF4444`, background `#121826`, surface `#1A2234`
- [ ] **Status color mapping** — Available=success, Occupied=warning, Unpaid=danger, Reserved=primary, Closed=muted
- [ ] **Brand accent** — `#FF6B35` (light), `#FB923C` (dark) for logo flame

### 3.3 Typography & Spacing (DESIGN_GUIDE.md §4–5)
- [ ] **Inter or Roboto font** — Currently using system default; should bundle Inter
- [ ] **Tabular figures for numerics** — POS totals, quantities must use tabular nums
- [ ] **Total bill prominence** — 24–28px semibold, `success` color
- [ ] **Corner radius** — 8px inputs/buttons, 10–12px cards/modals
- [ ] **Spacing scale** — 4/8/12/16/24/32px consistently applied

### 3.4 Modal Behaviors (DESIGN_GUIDE.md §7)
- [ ] **Scrim overlay** — All modals must have semi-transparent backdrop
- [ ] **Rounded surfaces** — 10–12px border radius on all modals
- [ ] **Keyboard focus trap** — Tab cycling within modal only
- [ ] **Close affordance** — X button or Escape key
- [ ] **Table Inquiry** — Floor sections, table cards with seat count and status color
- [ ] **Order Inquiry** — Status badges (Completed=green, On the way=blue, Cancelled=red)
- [ ] **Order Inquiry Filters** — Reset and Apply buttons, all filter fields
- [ ] **Order Details** — Two-column layout, Print + Close actions

---

## 4. Web Dashboard — Role-Specific Screens (High)

### 4.1 Missing Dashboard Home Views
- [ ] **OwnerDashboard completion** — Delta vs yesterday, voids, cash variance, FBR queue, low stock (file exists but incomplete)
- [ ] **ManagerDashboard completion** — Active orders list, staff on shift with roles, KPIs, FBR pending (file exists but incomplete)
- [ ] **BrandHQDashboard completion** — Franchisee aggregate, royalty, compliance flags, menu push status (file exists but incomplete)
- [ ] **AccountantDashboard completion** — Financial widgets only: revenue, expenses, tax, refunds (file exists but skeleton)

### 4.2 Missing Management Screens
- [ ] **Branch Management (Owner)** — CRUD for branches, operating hours, tax rules
- [ ] **Global Menu Editor (Owner)** — Categories, items, combos, variants, add-ons, branch assignment
- [ ] **Recipe (BOM) Builder (Owner)** — Ingredient linking with precise quantities per menu item
- [ ] **Deal & Promotion Manager (Owner)** — Time-based, branch-specific, auto-applied deals
- [ ] **Staff Management (Manager)** — Add/edit staff, assign roles per branch, deactivate
- [ ] **Shift Scheduler (Manager)** — Calendar view, shift windows, staff assignment, attendance
- [ ] **Floor & Table Layout Editor (Manager)** — Drag-and-drop floor plan, table CRUD, capacity
- [ ] **Kitchen Station Manager (Manager)** — Station creation, item-to-station routing rules
- [ ] **Inventory Dashboard (Store Keeper)** — Stock levels, GRN entry, stock count sessions
- [ ] **Wastage Logger (Store Keeper/Kitchen)** — Reason, quantity, photo, approval workflow
- [ ] **Supplier Directory (Store Keeper)** — Contact info, lead times, credit terms
- [ ] **Inter-Branch Transfer (Manager/Store Keeper)** — Request, dispatch, receive, dispute resolution
- [ ] **Audit Log Viewer (Auditor/Owner)** — Global, read-only, filterable by date, branch, actor, action
- [ ] **Financial Reports (Accountant)** — P&L, revenue by period, expense by category, tax reports
- [ ] **EOD / Z-Report Runner (Manager)** — Prerequisites check, day totals review, sign-off

---

## 5. Flutter Mobile/Tablet Apps (Critical)

> **STRATEGIC DECISION:** The current `apps/mobile` (Expo / React Native) is to be **deprecated and replaced** with a unified **Flutter stack** targeting both Android phones and Android tablets. All role-specific mobile/tablet surfaces must be rebuilt in Flutter. The existing VoidApprovalScreen.tsx and Expo infrastructure are interim only and will be removed once Flutter equivalents are operational.

### 5.1 Flutter Stack Requirements

| Requirement | Specification |
|-------------|---------------|
| **Framework** | Flutter 3.x with Dart |
| **Primary Targets** | Android phones (Rider, Manager, Owner) + Android tablets (Waiter, Kitchen) |
| **Minimum SDK** | Android API 21 (Android 5.0) for wide device support |
| **Tablet Form Factors** | 8" and 10" Android tablets for Waiter (floor) and KDS (kitchen wall-mount) |
| **Orientation** | Waiter/KDS = landscape; Rider/Manager/Owner = portrait |
| **Offline Capability** | Waiter App must function offline with sync on reconnection (§19) |
| **State Management** | Riverpod or Bloc for reactive real-time updates |
| **Real-Time** | WebSocket (Socket.io) for order status, 86 events, edit locks |
| **Push Notifications** | Firebase Cloud Messaging for approval requests and delivery assignments |
| **Local DB** | Drift (SQLite) or Hive for offline cart and pending actions |
| **Authentication** | Biometric (fingerprint) support for manager elevations |
| **Printing** | Bluetooth thermal printer support for kitchen printers (via `flutter_blue_plus` or `thermal_printer_plugin`) |

### 5.2 Critical Missing Apps

| App | Target Role | Device | Current Status |
|-----|-------------|--------|----------------|
| **Waiter App** | Waiter / Counter Staff | **Android Tablet** (8"–10", landscape) | ❌ Does not exist |
| **Rider App** | Rider / Delivery Staff | **Android Phone** (portrait) | ❌ Does not exist |
| **Manager Mobile** | Branch Manager | **Android Phone** (portrait) | ⚠️ Expo VoidApprovalScreen only — **replace with Flutter** |
| **Owner Mobile** | Owner / Super Admin | **Android Phone / Tablet** (responsive) | ❌ Does not exist |
| **Kitchen Station App** | Kitchen Staff | **Android Tablet** (10", wall-mounted, landscape) | ⚠️ kds-desktop exists but **must be replaced with Flutter** |

### 5.3 Flutter Design System & Theming

All Flutter apps must implement the DESIGN_GUIDE.md semantic palette locally per §10.1:

| Token | Light Theme | Dark Theme | Flutter `ColorScheme` Mapping |
|-------|-------------|------------|----------------------------|
| `primary` | `#1A73E8` | `#3B82F6` | `ColorScheme.primary` |
| `primaryForeground` | `#FFFFFF` | `#FFFFFF` | `onPrimary` |
| `success` | `#28A745` | `#22C55E` | custom `success` extension |
| `warning` | `#FFC107` | `#F59E0B` | custom `warning` extension |
| `danger` | `#DC3545` | `#EF4444` | `error` |
| `background` | `#F8F9FA` | `#121826` | `scaffoldBackgroundColor` |
| `surface` | `#FFFFFF` | `#1A2234` | `ColorScheme.surface` |
| `surfaceMuted` | `#F1F3F5` | `#243047` | `dividerColor` / card alt |
| `border` | `#E9ECEF` | `#2D3B55` | `dividerColor` |
| `textPrimary` | `#212529` | `#F8FAFC` | `ColorScheme.onSurface` |
| `textSecondary` | `#6C757D` | `#94A3B8` | `ColorScheme.onSurfaceVariant` |
| `brandAccent` | `#FF6B35` | `#FB923C` | custom `brand` extension |

**Additional Flutter-specific requirements:**
- [ ] **Typography:** Use `google_fonts` package with Inter font family; tabular figures for all prices and quantities
- [ ] **Touch targets:** Minimum 60×60dp for tablet apps (waiter/KDS), 48×48dp for phone apps (rider/manager)
- [ ] **Tablet density:** Waiter/KDS use compact layouts with high information density; avoid excessive padding
- [ ] **Bottom sheets** for modals on phone form factors; **side sheets/dialogs** on tablet landscape
- [ ] **Navigation:** Phone = bottom nav bar; Tablet = rail navigation or permanent drawer
- [ ] **High-contrast KDS theme:** Kitchen apps must have maximum readability under fluorescent lighting — larger fonts, high contrast, no subtle greys

### 5.4 Waiter App — Required Screens
Per §14 and QSR_Roles §4:
- Floor map with table statuses
- Table seating and customer count
- Order creation with menu browsing
- Send to kitchen with station routing
- Real-time kitchen status per item
- Table transfer and merge
- Bill request and split
- Cleaning requested status
- Item 86 real-time alerts
- Edit lock coordination with cashier

### 5.5 Rider App — Required Screens
Per §15 and QSR_Roles §6:
- Assigned orders list (scoped to rider only)
- Order detail with customer info, address, COD amount
- Delivery status flow: Assigned → Accepted → Picked Up → On Route → Delivered/Failed
- COD collection logging
- Failed delivery reason capture
- Customer phone dial integration

### 5.6 Manager Mobile — Required Screens
Per QSR_Roles §2 and §4.7:
- Active orders view (branch-scoped, real-time)
- Staff on shift (who is clocked in, since when)
- KPI cards (revenue today, order count, voids, cash variance)
- Approval queue (discounts, refunds, voids, wastage)
- EOD trigger from mobile (§20.2)
- Item 86 history (which items, when, by which station)
- Low stock alert push notifications (§7.10)
- Void approval (currently the ONLY existing mobile screen — to be replaced)

### 5.7 Owner Mobile — Required Screens
Per QSR_Roles §1:
- Multi-branch overview (all branches status, aggregate revenue)
- Audit log viewer (global, read-only, searchable)
- Financial summary (branch-wise P&L, expenses, tax liabilities)
- Staff performance across branches
- Push notifications for high-value approvals

### 5.8 Kitchen Station App — Required Screens (Flutter Tablet)
Per §13 and QSR_Roles §5:
- Ticket queue with item status buttons
- Elapsed time display
- Special notes display
- 86 (Out of Stock) button
- Thermal printer integration
- Sound alerts

---

## 6. Kitchen Display System (KDS) (Critical)

### 6.1 Per-Station Requirements (§13, QSR_Roles §5)
- [ ] **Ticket queue** — Only items for assigned station, sorted by time
- [ ] **Item status buttons** — Pending, Preparing, Ready, Served
- [ ] **Elapsed time display** — Minutes:seconds since ticket received
- [ ] **Special notes** — Allergies, custom requests prominently displayed
- [ ] **86 (Out of Stock) button** — Per menu item, propagates to POS/Waiter in 2 seconds
- [ ] **Thermal printer integration** — Parallel print as backup
- [ ] **Sound alerts** — New ticket arrival, item ready

---

## 7. Backend/API Gaps (Medium)

### 7.1 Missing API Endpoints
- [ ] `POST /api/v1/elevation-tokens` — Issue manager elevation token with TTL and scope
- [ ] `POST /api/v1/elevation-tokens/{id}/consume` — Consume token for single-use actions
- [ ] `GET /api/v1/elevation-tokens/active` — List active tokens for session
- [ ] `POST /api/v1/orders/{id}/void` — Void pre-kitchen order with reason
- [ ] `POST /api/v1/orders/{id}/cancel` — Cancel post-kitchen order with per-item stock reversal
- [ ] `POST /api/v1/orders/{id}/refund` — Refund with original-tender enforcement
- [ ] `POST /api/v1/orders/{id}/refund/cross-tender` — Cross-tender refund with dual approval
- [ ] `POST /api/v1/cash-drawer/pay-in` — Cash drop in with manager elevation
- [ ] `POST /api/v1/cash-drawer/pay-out` — Cash drop out with category and photo
- [ ] `POST /api/v1/cash-drawer/float-drop` — Mid-shift safe drop with two-person count
- [ ] `POST /api/v1/cash-drawer/no-sale` — Drawer open without transaction with reason
- [ ] `POST /api/v1/eod/run` — Initiate End-of-Day with prerequisite check
- [ ] `POST /api/v1/eod/{id}/sign-off` — Sign off Z-Report
- [ ] `POST /api/v1/eod/{id}/reopen` — Owner-level day reopen with reason
- [ ] `POST /api/v1/menu/items/{id}/86` — Kitchen marks item out of stock
- [ ] `POST /api/v1/menu/items/{id}/un-86` — Manager/store keeper restocks item
- [ ] `POST /api/v1/stock-counts` — Create blind stock count session
- [ ] `POST /api/v1/stock-counts/{id}/submit` — Submit counted values
- [ ] `POST /api/v1/stock-counts/{id}/variance-review` — Branch manager reviews variance

### 7.2 Missing Business Logic
- [ ] **Self-approval guard middleware** — Reject if actor == approver on all approval endpoints
- [ ] **Elevation token validation** — Check TTL, scope, terminal, session on every manager-gated action
- [ ] **Order version check** — Reject writes where incoming_version != server_version
- [ ] **Edit lock management** — Acquire, release, auto-expire, takeover protocol
- [ ] **Blind count enforcement** — API must not return system quantities during count entry
- [ ] **Tax calculation engine** — Discount-then-tax formula, inclusive vs exclusive, service charge
- [ ] **Refund tender matching** — Verify refund method matches original payment method
- [ ] **Cross-tender dual approval** — Require two distinct manager-tier approvals
- [ ] **No-sale rate limiter** — Per-shift counter, pattern detection over 7-day window
- [ ] **EOD prerequisite validator** — All shifts closed, aggregator orders resolved
- [ ] **Item 86 event bus** — Publish to branch subscribers within 2 seconds
- [ ] **WAC snapshot storage** — Store WAC on every inventory movement for reproducibility

---

## 8. Database Schema Gaps (Medium)

### 8.1 Missing Tables
- [ ] `elevation_tokens` — token_id, issuer_id, terminal_id, session_id, scope, ttl, issued_at, consumed_at
- [ ] `edit_locks` — order_id, holder_user_id, holder_terminal_id, acquired_at, expires_at
- [ ] `stock_counts` — id, tenant_id, outlet_id, status, scope, launched_by, launched_at, reviewed_by
- [ ] `stock_count_lines` — count_id, item_id, system_qty (hidden until review), counted_qty, variance
- [ ] `cash_drawer_events` — id, tenant_id, outlet_id, session_id, event_type, amount, category, approver_id
- [ ] `eod_reports` / `z_reports` — id, tenant_id, outlet_id, business_date, status, signed_off_by, signed_off_at
- [ ] `eod_blockers` — report_id, blocker_type, description, resolved_at
- [ ] `item_86_events` — id, tenant_id, outlet_id, item_id, station_id, triggered_by, triggered_at, reversed_by, reversed_at
- [ ] `void_logs` — id, order_id, actor_id, items_json, reason, timestamp
- [ ] `cancel_logs` — id, order_id, actor_id, approver_id, per_item_status_json, stock_reversal_json, reason, timestamp
- [ ] `refund_logs` — id, order_id, actor_id, approver_ids, original_tender_json, refund_tender_json, reason_code, auditor_flag
- [ ] `reprint_logs` — id, order_id, actor_id, terminal_id, timestamp

### 8.2 Missing Columns on Existing Tables
- [ ] `orders.local_order_id` — Store offline `OFF-*` ID permanently for traceability (§19.2)
- [ ] `orders.version` — Optimistic locking version integer (§12.9)
- [ ] `orders.edit_lock_holder` — Current edit lock user/terminal (§12.9)
- [ ] `orders.edit_lock_expires` — Edit lock expiry timestamp (§12.9)
- [ ] `inventory_movements.wac_snapshot` — WAC value at time of movement (§7.12)
- [ ] `grn_records.wac_at_grn` — Snapshot of WAC used for this GRN (§7.12)

---

## 9. Audit & Compliance Events (Medium)

### 9.1 Missing Audit Event Types
Per §18.2 and operational guide:
- [ ] `order.voided` — actor, order draft, items, reason
- [ ] `order.cancelled` — actor, approver, per-item kitchen status, stock reversal decisions
- [ ] `order.refunded.cross_tender` — actor, two approvers, original tender, refund tender
- [ ] `cash.payin` — actor, approver, amount, category
- [ ] `cash.payout` — actor, approver, amount, recipient, category
- [ ] `cash.float_drop` — actor, approver, witness, amount, bag number
- [ ] `cash.no_sale` — actor, reason, shift context
- [ ] `item.86_triggered` — actor, item, station, timestamp
- [ ] `item.86_reverted` — actor, item, basis (GRN/transfer/manual)
- [ ] `elevation_token.issued` — issuer, terminal, session, scope, TTL
- [ ] `elevation_token.consumed` — token_id, action, timestamp
- [ ] `self_approval.blocked` — actor, action attempted, target record
- [ ] `stock.transfer_dispatched` — transfer_id, sending_branch, items
- [ ] `stock.transfer_received` — transfer_id, receiving_branch, quantities
- [ ] `stock.transfer_disputed` — transfer_id, discrepancy, resolution
- [ ] `eod.initiated` — branch, date, actor
- [ ] `eod.signed_off` — branch, date, actor, note
- [ ] `eod.reopened` — branch, date, actor, reason
- [ ] `receipt.reprinted` — actor, order, terminal, timestamp
- [ ] `aggregator.order_ingested` — platform, order_id, actor

---

## 10. Design System Implementation (Medium)

### 10.1 Per-App Token Ownership (DESIGN_GUIDE.md §10)
- [ ] **POS Desktop** — Local theme file with all hex values duplicated from §3
- [ ] **Web Dashboard** — CSS variables or Tailwind config matching §3 tokens
- [ ] **Mobile (Flutter)** — `ThemeData` light/dark with `ColorScheme` mapped from §3
- [ ] **KDS** — Theme tokens for high-visibility kitchen environment

### 10.2 Component Library
- [ ] **Shared button component** — Primary, secondary, danger, ghost variants with correct radii
- [ ] **Status badge component** — All 7 status colors, with text label (never color alone)
- [ ] **Modal component** — Scrim, rounded surface, focus trap, close affordance
- [ ] **Input component** — 8px radius, border colors from §3
- [ ] **Card component** — Surface colors, shadow (light) or border (dark)
- [ ] **Data table component** — Status badges, tabular numerics, sortable headers
- [ ] **Toast/Notification component** — For 86 events, approval requests, low stock

---

## 11. Deferred Items from Operational Guide §23

These are noted as non-binding evaluation observations but represent real operational gaps:

| # | Item | Rationale for Deferral | Future Phase |
|---|------|------------------------|--------------|
| 1 | Kitchen production vs POS sales reconciliation report | Hooks exist; report is straightforward to add | Phase 10 |
| 2 | Course firing / hold-and-fire | All items fire simultaneously per current §13.6 | Phase 10 |
| 3 | Tip handling | Not modeled for Pakistani QSR; cash tip line on receipt | Phase 10 |
| 4 | Service charge configuration UI | Structurally supported in §1.2.1 but no UI built | Phase 10 |
| 5 | Multi-level BOM (semi-finished items) | Current recipe model is single-level | Phase 10 |
| 6 | Batch/lot/FEFO tracking | Expiry date tracked per GRN; full lot tracking not built | Phase 10 |
| 7 | Regional hierarchy (Region → Cluster → Branch) | For chains beyond ~15 branches | Phase 10 |
| 8 | Receipt reprint elevation for refund receipts | Currently all reprints are equal per §20.5 | Phase 10 |
| 9 | Customer-facing display (CFD) | Nice-to-have for counter transparency | Phase 10 |
| 10 | Dispute/chargeback workflow | For delivery and aggregator complaints | Phase 10 |
| 11 | Partial-quantity ready handling on KDS | 4 burgers ordered, 2 ready — not in v2 | Phase 10 |

---

## Summary Statistics

| Category | Critical (🔴) | High (🟡) | Medium (🟢) | Total |
|----------|--------------|-----------|-------------|-------|
| Role-Based Surfaces | 3 | 3 | 3 | 9 |
| Operational Workflows | 2 | 8 | 5 | 15 |
| POS Desktop UI/UX | 1 | 6 | 3 | 10 |
| Web Dashboard Screens | 2 | 4 | 2 | 8 |
| Flutter Mobile/Tablet | 5 | 0 | 0 | 5 |
| Kitchen Display System | 1 | 0 | 0 | 1 |
| Backend/API Gaps | 0 | 2 | 4 | 6 |
| Database Schema | 0 | 1 | 3 | 4 |
| Audit Events | 0 | 0 | 4 | 4 |
| Design System | 0 | 0 | 3 | 3 |
| **TOTALS** | **14** | **24** | **27** | **65** |

---

## Next Steps Recommendation

1. **Immediate (Critical Path):** Build Waiter App, Rider App, and KDS — these are completely missing and block operational staff from using the system.
2. **Short-term:** Implement self-approval prevention, elevation tokens, and edit locks — these are security-critical business rules.
3. **Medium-term:** Complete POS Desktop layout per DESIGN_GUIDE.md and add all modal behaviors.
4. **Ongoing:** Build out web dashboard role-specific screens for Store Keeper, Accountant, and Auditor.

---

*Document compiled from:*
- `QSR_Roles_AccessControl.md` (9 roles, permissions, surfaces)
- `QSR_Complete_Operational_Guide.md` (v1 workflows)
- `qsr_complete_operational_guide_v2.md` (v2 additions, §1–§23)
- `DESIGN_GUIDE.md` (visual design, tokens, layout)
- Current codebase audit (apps/api, apps/web-dashboard, apps/pos-desktop, apps/mobile, apps/kds-desktop, packages/db, packages/validators)
