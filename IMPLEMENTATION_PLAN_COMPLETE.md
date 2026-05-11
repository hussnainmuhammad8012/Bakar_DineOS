# DineOS — Complete Implementation Plan
## Zero-Gap Roadmap: From Current State to Production-Ready

> **Document Purpose:** This is the single source of truth for completing DineOS. Every feature, route, component, API call, database table, and business rule is specified here. No item is left as "to be determined."

---

## Table of Contents

1. [Current State Snapshot](#1-current-state-snapshot)
2. [Design System Alignment (All Apps)](#2-design-system-alignment-all-apps)
3. [Web Dashboard (`apps/web-dashboard`) — Complete Specification](#3-web-dashboard-complete-specification)
4. [Backend API — Completeness Matrix](#4-backend-api--completeness-matrix)
5. [Database Schema — Final Verification](#5-database-schema--final-verification)
6. [Flutter Mobile Apps — Completion Roadmap](#6-flutter-mobile-apps--completion-roadmap)
7. [POS Desktop — Completion Roadmap](#7-pos-desktop--completion-roadmap)
8. [Security & Compliance Middleware](#8-security--compliance-middleware)
9. [Implementation Order (Sprint Plan)](#9-implementation-order-sprint-plan)
10. [Testing & QA Strategy](#10-testing--qa-strategy)

---

## 1. Current State Snapshot

### 1.1 What Exists Today

| App | Status | Notes |
|-----|--------|-------|
| `apps/api` | ~70% | Core CRUD routes exist. Middleware gaps: self-approval, elevation token validation, edit locks, blind count enforcement, tender matching, no-sale rate limiting, EOD prerequisite validator, 86 event bus |
| `apps/web-dashboard` | ~40% | Next.js app shell, login, middleware JWT, sidebar, some dashboard pages. Missing: most role-specific screens, proper DESIGN_GUIDE.md theming, RBAC route guards |
| `apps/pos-desktop` | ~30% | Electron shell, some modals (Void, PinOverride, Cancel). Missing: three-column layout, header/footer, catalog grid, cash drawer, split bill, hold/resume, theme toggle |
| `apps/mobile` (Flutter) | ~35% | App shells for all 5 roles, theme system, basic screens with mock data. Missing: order creation, delivery status flow, real-time integration, offline DB |
| `apps/kds-desktop` | ~20% | Legacy Electron app. Flutter Kitchen app shell exists with queue/history/86 screens but needs real ticket queue, timers, sound alerts |
| `packages/db` | ~85% | Core schema complete. Missing some columns on existing tables (see §5) |
| `packages/auth` | ~80% | JWT, RBAC, audit types complete. Missing: self-approval middleware, elevation token consumption validation |

### 1.2 Role Coverage Matrix

| Role | Web Dashboard | POS | Flutter Mobile | KDS | Status |
|------|-------------|-----|----------------|-----|--------|
| **Owner** | Skeleton exists (OwnerDashboard.tsx) | N/A | Shell + mock screens | N/A | 🟡 Partial |
| **Branch Manager** | Skeleton exists (ManagerDashboard.tsx) | N/A | Shell + some API screens | N/A | 🟡 Partial |
| **Cashier** | N/A | Partial (some modals) | N/A | N/A | 🟡 Partial |
| **Waiter** | N/A | N/A | Shell + floor/orders/kitchen screens | N/A | 🟡 Partial |
| **Kitchen Staff** | N/A | N/A | N/A | Flutter shell with mock data | 🟡 Partial |
| **Rider** | N/A | N/A | Shell + deliveries/earnings/profile | N/A | 🟡 Partial |
| **Store Keeper** | Skeleton exists (StoreKeeperDashboard.tsx) | N/A | N/A | N/A | 🔴 Minimal |
| **Accountant** | Skeleton exists (AccountantDashboard.tsx) | N/A | N/A | N/A | 🔴 Minimal |
| **Auditor** | Skeleton exists (AuditorDashboard.tsx) | N/A | N/A | N/A | 🔴 Minimal |

---

## 2. Design System Alignment (All Apps)

### 2.1 Canonical Token Reference

Source of truth: `DESIGN_GUIDE.md` Section 3. Every app MUST duplicate these values locally.

#### Light Theme

| Token | Hex | Flutter `ColorScheme` | Tailwind Class | Usage |
|-------|-----|----------------------|----------------|-------|
| `primary` | `#1A73E8` | `ColorScheme.primary` | `text-blue-600` / `bg-blue-600` | Primary buttons, active tabs, links, reserved accents |
| `primaryForeground` | `#FFFFFF` | `onPrimary` | `text-white` | Text/icons on primary buttons |
| `success` | `#28A745` | Custom extension `success` | `text-green-600` / `bg-green-600` | Available, completed, online indicator, **total bill** |
| `warning` | `#FFC107` | Custom extension `warning` | `text-amber-500` / `bg-amber-500` | Occupied, pending attention |
| `danger` | `#DC3545` | `ColorScheme.error` | `text-red-600` / `bg-red-600` | Unpaid, cancelled, destructive actions, critical alerts |
| `background` | `#F8F9FA` | `scaffoldBackgroundColor` | `bg-gray-50` | App canvas |
| `surface` | `#FFFFFF` | `ColorScheme.surface` | `bg-white` | Cards, modals, sidebar panels |
| `surfaceMuted` | `#F1F3F5` | Custom `surfaceMuted` | `bg-gray-100` | Inset rows, table header band |
| `border` | `#E9ECEF` | `dividerColor` | `border-gray-200` | Dividers, inputs |
| `textPrimary` | `#212529` | `ColorScheme.onSurface` | `text-gray-900` | Main labels |
| `textSecondary` | `#6C757D` | `ColorScheme.onSurfaceVariant` | `text-gray-500` | Hints, column headers, timestamps |
| `brandAccent` | `#FF6B35` | Custom `brand` | `text-orange-500` / `bg-orange-500` | Logo flame — use sparingly |

#### Dark Theme

| Token | Hex | Tailwind Class (dark:) |
|-------|-----|------------------------|
| `primary` | `#3B82F6` | `dark:text-blue-500` |
| `success` | `#22C55E` | `dark:text-green-500` |
| `warning` | `#F59E0B` | `dark:text-amber-500` |
| `danger` | `#EF4444` | `dark:text-red-500` |
| `background` | `#121826` | `dark:bg-[#121826]` |
| `surface` | `#1A2234` | `dark:bg-[#1A2234]` |
| `surfaceMuted` | `#243047` | `dark:bg-[#243047]` |
| `border` | `#2D3B55` | `dark:border-[#2D3B55]` |
| `textPrimary` | `#F8FAFC` | `dark:text-gray-50` |
| `textSecondary` | `#94A3B8` | `dark:text-gray-400` |
| `brandAccent` | `#FB923C` | `dark:text-orange-400` |

### 2.2 Per-App Token File Requirements

| App | File Path | Action Required |
|-----|-----------|-----------------|
| `web-dashboard` | `src/app/globals.css` (CSS variables) + `tailwind.config.js` | **UPDATE REQUIRED** — current `surface` colors and `brand` palette do NOT match DESIGN_GUIDE.md. Replace with canonical tokens above. |
| `pos-desktop` | `src/styles/tokens.css` or equivalent | **CREATE** — CSS custom properties for all tokens; light + dark class toggling. |
| `mobile` (Flutter) | `lib/core/theme/app_theme.dart` | **UPDATE REQUIRED** — verify all hex values match exactly. Add `surfaceMuted` and `brandAccent` extensions to `ColorScheme`. |
| `kds-desktop` (Flutter) | `lib/core/theme/kds_theme.dart` (or use app_theme.dart high-contrast) | **VERIFY** — high-contrast KDS theme uses maximum contrast. No subtle greys. |

### 2.3 Web Dashboard Theme Update (Critical — First Task)

Current `tailwind.config.js` has incorrect values:
- `surface.DEFAULT: '#0f172a'` → Should be `background: '#121826'` (dark) / `'#F8F9FA'` (light)
- `surface.2: '#1e293b'` → Should be `surface: '#1A2234'` (dark) / `'#FFFFFF'` (light)
- `brand` palette uses amber/gold → Should use `primary: '#1A73E8'` (light) / `'#3B82F6'` (dark)

**Exact changes to make:**

```js
// tailwind.config.js — COLORS SECTION REPLACEMENT
extend: {
  colors: {
    // Primary / semantic tokens from DESIGN_GUIDE.md §3
    primary: {
      DEFAULT: '#1A73E8',      // light
      dark: '#3B82F6',         // dark
      foreground: '#FFFFFF',
    },
    success: {
      DEFAULT: '#28A745',
      dark: '#22C55E',
    },
    warning: {
      DEFAULT: '#FFC107',
      dark: '#F59E0B',
    },
    danger: {
      DEFAULT: '#DC3545',
      dark: '#EF4444',
    },
    surface: {
      DEFAULT: '#FFFFFF',      // light surface
      muted: '#F1F3F5',        // light muted
      dark: '#1A2234',         // dark surface
      'dark-muted': '#243047', // dark muted
    },
    background: {
      DEFAULT: '#F8F9FA',
      dark: '#121826',
    },
    border: {
      DEFAULT: '#E9ECEF',
      dark: '#2D3B55',
    },
    brand: {
      DEFAULT: '#FF6B35',
      dark: '#FB923C',
    },
  },
  // ... rest of config
}
```

**CSS Variables in `globals.css` must be updated** to use these tokens for both light and dark modes (`.dark` class toggle).

---

## 3. Web Dashboard — Complete Specification

### 3.1 Architecture Decisions (Non-Negotiable)

| Decision | Value | Rationale |
|----------|-------|-----------|
| Framework | Next.js 14 App Router | Already in use |
| Styling | Tailwind CSS + CSS variables | Already in use; align with DESIGN_GUIDE.md |
| State Management | Server Components by default; React Context for auth/session; SWR for client data fetching | Optimal for dashboard data |
| Data Fetching | Server Components → direct API calls; Client Components → `swr` hooks with revalidation | Standard Next.js pattern |
| Role-Based Routing | Middleware + layout-level role checks | Prevents unauthorized access before render |
| Charts | Recharts (already likely used) or Tremor | Match existing stack |
| Tables | TanStack Table (React Table v8) | Industry standard for dashboard tables |
| Forms | React Hook Form + Zod | Type-safe validation |
| Notifications | Sonner (toast) + custom in-app notification drawer | Already have NotificationsDrawer.tsx |

### 3.2 Route Structure (Role-Based Access)

All routes live under `src/app/(dashboard)/`. The `(dashboard)` group layout handles auth and sidebar.

#### 3.2.1 Route Guard Middleware Pattern

Create `src/lib/rbac.ts`:

```typescript
export const ROLE_ROUTES: Record<string, string[]> = {
  owner: [
    '/', '/home', '/outlets', '/outlets/[outletId]/config',
    '/outlets/[outletId]/menu', '/brands', '/brands/[brandId]/menu',
    '/menu', '/users', '/finance', '/finance/ledger',
    '/inventory', '/inventory/purchase-orders', '/inventory/vendors',
    '/inventory/stock-take', '/orders', '/reports',
    '/marketing/promotions', '/loyalty', '/reviews',
    '/compliance', '/compliance/test', '/settings',
    '/settings/notifications', '/settings/receipt-template',
    '/audit', '/staff', '/staff/performance',
  ],
  outlet_manager: [
    '/', '/home', '/manager', '/orders', '/inventory',
    '/inventory/stock-take', '/inventory/vendors',
    '/menu', '/users', '/settings', '/settings/notifications',
    '/reviews', '/reports',
    '/staff', '/staff/performance', '/staff/shifts',
    '/floor', '/floor/layout', '/floor/tables',
    '/kitchen-monitor', '/rider-performance',
    '/approvals', '/eod',
  ],
  store_keeper: [
    '/', '/home', '/inventory', '/inventory/purchase-orders',
    '/inventory/vendors', '/inventory/stock-take',
    '/settings', '/settings/notifications',
  ],
  accountant: [
    '/', '/home', '/finance', '/finance/ledger',
    '/finance/reports', '/finance/tax',
    '/finance/expenses', '/finance/refunds',
    '/finance/salary', '/orders', '/reports',
    '/settings', '/settings/notifications',
  ],
  auditor: [
    '/', '/home', '/audit', '/audit/transactions',
    '/audit/refunds', '/audit/discounts',
    '/audit/staff-activity', '/audit/flags',
    '/finance', '/finance/ledger',
    '/orders', '/reports', '/inventory',
    '/settings', '/settings/notifications',
  ],
  brand_manager: [
    '/', '/home', '/brands', '/brands/[brandId]/menu',
    '/menu', '/outlets', '/reports',
    '/settings', '/settings/notifications',
  ],
};

export function canAccess(roleKeys: string[], path: string): boolean {
  for (const role of roleKeys) {
    const allowed = ROLE_ROUTES[role] ?? [];
    // Simple prefix match; for [dynamic] segments use regex
    if (allowed.some(p => path === p || path.startsWith(p.replace(/\[.*?\]/g, '')))) {
      return true;
    }
  }
  return false;
}
```

**Middleware enforcement:** In `middleware.ts`, after JWT verification, check `canAccess(roleKeys, pathname)` and redirect to `/` with error if denied.

**Layout enforcement:** In `src/app/(dashboard)/layout.tsx`, decode role from headers and conditionally render sidebar items. Unauthorized nav items must be hidden.

#### 3.2.2 Complete Route Inventory

| Route | Role(s) | Screen Name | Status | Priority |
|-------|---------|-------------|--------|----------|
| `/` (root) | All | Role-detected redirect to `/home` | ✅ Exists | — |
| `/home` | All | `RoleTailoredDashboard` — widget grid per role | ⚠️ Skeleton | 🔴 P0 |
| `/outlets` | Owner, Brand Manager | `OutletManagementPage` — CRUD branches, operating hours, tax rules | ❌ Missing | 🔴 P0 |
| `/outlets/[outletId]/config` | Owner, Brand Manager | `OutletConfigPage` — branch-specific settings | ⚠️ Exists | 🟡 P1 |
| `/outlets/[outletId]/menu` | Owner, Brand Manager | `OutletMenuAssignmentPage` — item-to-branch assignment | ❌ Missing | 🟡 P1 |
| `/brands` | Owner, Brand Manager | `BrandManagementPage` — brand CRUD | ❌ Missing | 🟡 P2 |
| `/brands/[brandId]/menu` | Owner, Brand Manager | `BrandMenuEditorPage` — global menu CRUD | ⚠️ Exists | 🟡 P1 |
| `/menu` | Owner, Manager, Brand Manager | `MenuEditorPage` — items, categories, combos, variants, add-ons | ⚠️ Exists | 🟡 P1 |
| `/users` | Owner, Manager | `StaffManagementPage` — add/edit staff, roles, deactivate | ⚠️ Exists | 🟡 P1 |
| `/finance` | Owner, Accountant, Auditor | `FinanceOverviewPage` — P&L, revenue, expenses | ❌ Missing | 🔴 P0 |
| `/finance/ledger` | Owner, Accountant, Auditor | `LedgerPage` — transaction ledger | ⚠️ Exists | 🟡 P1 |
| `/finance/reports` | Owner, Accountant | `FinancialReportsPage` — revenue by period, export | ❌ Missing | 🔴 P0 |
| `/finance/tax` | Owner, Accountant | `TaxReportsPage` — FBR/PRA collection per period, export | ❌ Missing | 🔴 P0 |
| `/finance/expenses` | Owner, Accountant | `ExpensesPage` — operational expenses by category | ❌ Missing | 🟡 P1 |
| `/finance/refunds` | Owner, Accountant, Auditor | `RefundImpactPage` — financial impact of refunds | ❌ Missing | 🟡 P1 |
| `/finance/salary` | Owner, Accountant | `SalaryLogPage` — external salary disbursement records | ❌ Missing | 🟡 P2 |
| `/inventory` | Manager, Store Keeper, Auditor | `InventoryDashboardPage` — stock levels, GRN, counts | ⚠️ Exists | 🔴 P0 |
| `/inventory/purchase-orders` | Manager, Store Keeper | `PurchaseOrdersPage` — GRN entry, supplier invoices | ⚠️ Exists | 🟡 P1 |
| `/inventory/vendors` | Manager, Store Keeper | `VendorDirectoryPage` — supplier contacts, lead times, credit | ⚠️ Exists | 🟡 P1 |
| `/inventory/stock-take` | Manager, Store Keeper, Auditor | `StockTakePage` — blind count sessions, variance review | ⚠️ Exists | 🟡 P1 |
| `/orders` | Owner, Manager, Accountant, Auditor | `OrdersPage` — global order list with filters | ⚠️ Exists | 🟡 P1 |
| `/reports` | Owner, Manager, Accountant, Auditor | `ReportsPage` — role-scoped reports | ⚠️ Exists | 🟡 P1 |
| `/marketing/promotions` | Owner, Manager | `PromotionsPage` — deals, time-based, branch-specific | ⚠️ Exists | 🟡 P2 |
| `/loyalty` | Owner, Manager | `LoyaltyPage` — points, tiers, campaigns | ⚠️ Exists | 🟡 P2 |
| `/reviews` | Manager | `ReviewsPage` — customer reviews | ⚠️ Exists | 🟡 P2 |
| `/compliance` | Owner | `CompliancePage` — feature flags, queue, production switch | ✅ Exists | — |
| `/settings` | All | `SettingsPage` — user preferences, profile | ⚠️ Exists | 🟡 P1 |
| `/settings/notifications` | All | `NotificationSettingsPage` | ⚠️ Exists | 🟡 P2 |
| `/settings/receipt-template` | Owner, Manager | `ReceiptTemplatePage` | ⚠️ Exists | 🟡 P2 |
| **NEW:** `/audit` | Owner, Auditor | `AuditLogViewerPage` — global, searchable, filterable | ❌ Missing | 🔴 P0 |
| **NEW:** `/audit/transactions` | Owner, Auditor | `TransactionAuditPage` | ❌ Missing | 🟡 P1 |
| **NEW:** `/audit/refunds` | Owner, Auditor | `RefundAuditPage` | ❌ Missing | 🟡 P1 |
| **NEW:** `/audit/discounts` | Owner, Auditor | `DiscountAuditPage` | ❌ Missing | 🟡 P1 |
| **NEW:** `/audit/staff-activity` | Owner, Auditor | `StaffActivityPage` — login times, actions per session | ❌ Missing | 🟡 P1 |
| **NEW:** `/audit/flags` | Owner, Auditor | `PriorityFlagsPage` — cross-tender refunds, self-approval failures, negative stock | ❌ Missing | 🔴 P0 |
| **NEW:** `/staff` | Manager | `StaffManagementPage` — branch staff CRUD | ⚠️ Exists (partial) | 🟡 P1 |
| **NEW:** `/staff/performance` | Manager, Owner | `StaffPerformancePage` — attendance, metrics | ❌ Missing | 🟡 P1 |
| **NEW:** `/staff/shifts` | Manager | `ShiftSchedulerPage` — calendar, shift windows, assignments | ❌ Missing | 🔴 P0 |
| **NEW:** `/floor` | Manager | `FloorManagementPage` — floors, halls, tables | ❌ Missing | 🔴 P0 |
| **NEW:** `/floor/layout` | Manager | `FloorLayoutEditorPage` — drag-and-drop floor plan | ❌ Missing | 🔴 P0 |
| **NEW:** `/floor/tables` | Manager | `TableOperationsPage` — enable/disable, force-close | ❌ Missing | 🟡 P1 |
| **NEW:** `/kitchen-monitor` | Manager | `KitchenMonitorPage` — KDS queue status across stations | ❌ Missing | 🟡 P1 |
| **NEW:** `/rider-performance` | Manager | `RiderPerformancePage` — delivery times, assignments | ❌ Missing | 🟡 P2 |
| **NEW:** `/approvals` | Manager | `ApprovalQueuePage` — discounts, refunds, voids, wastage | ❌ Missing | 🔴 P0 |
| **NEW:** `/eod` | Manager | `EodRunnerPage` — prerequisites check, Z-report review, sign-off | ❌ Missing | 🔴 P0 |
| `/combined` | ??? | ??? | ⚠️ Exists | — |

### 3.3 Component Architecture

Create the following reusable component library under `src/components/ui/`:

| Component | File | Props Interface | Design Guide Reference |
|-----------|------|-----------------|----------------------|
| `Button` | `ui/Button.tsx` | `variant: 'primary' \| 'secondary' \| 'danger' \| 'ghost' \| 'outline'`, `size: 'sm' \| 'md' \| 'lg'`, `isLoading`, `disabled` | §5 — 8px radius, primary = `#1A73E8` |
| `StatusBadge` | `ui/StatusBadge.tsx` | `status: string`, `size: 'sm' \| 'md'` | §3.3 — color + label, never color alone |
| `Card` | `ui/Card.tsx` | `variant: 'default' \| 'muted'`, `padding: 'sm' \| 'md' \| 'lg'` | §5 — 10-12px radius, surface colors |
| `DataTable` | `ui/DataTable.tsx` | `columns`, `data`, `sortable`, `pagination`, `onRowClick` | §5 — status badges, tabular numerics |
| `Modal` | `ui/Modal.tsx` | `isOpen`, `onClose`, `title`, `size: 'sm' \| 'md' \| 'lg' \| 'xl'`, `footerActions` | §7 — scrim overlay, rounded surface, focus trap, X/Escape close |
| `Input` | `ui/Input.tsx` | `label`, `error`, `helperText`, `type`, `icon` | §5 — 8px radius, border colors |
| `Select` | `ui/Select.tsx` | `label`, `options`, `value`, `onChange`, `error` | Same styling as Input |
| `DateRangePicker` | `ui/DateRangePicker.tsx` | `start`, `end`, `onChange` | For audit, reports, order inquiry |
| `Toast` | (use Sonner) | — | Already have NotificationsDrawer.tsx |
| `KpiCard` | `dashboard/KpiCard.tsx` | `title`, `value`, `trend`, `trendDirection`, `icon`, `color` | §5 — metric cards with trend |
| `ChartCard` | `dashboard/ChartCard.tsx` | `title`, `type: 'line' \| 'bar' \| 'pie'`, `data`, `height` | §5 — chart container |
| `AlertBanner` | `ui/AlertBanner.tsx` | `severity: 'info' \| 'warning' \| 'error' \| 'success'`, `message`, `action?` | §3.3 — amber/red banners |

### 3.4 Data Layer Specification

Create `src/lib/api.ts` — a typed API client wrapper:

```typescript
const API_BASE = process.env.NEXT_PUBLIC_API_BASE || 'http://localhost:3001/v1';

class DashboardApi {
  private token: string;
  constructor(token: string) { this.token = token; }

  // ── Dashboard KPIs ──
  async getDashboardKpis(scope: 'all' | 'outlet', outletId?: string): Promise<KpiResponse> {
    return this.get('/dashboard/kpis', { scope, outlet_id: outletId });
  }

  // ── Outlets (Owner) ──
  async getOutlets(): Promise<Outlet[]> { return this.get('/outlets'); }
  async createOutlet(data: OutletCreate): Promise<Outlet> { return this.post('/outlets', data); }
  async updateOutlet(id: string, data: OutletUpdate): Promise<Outlet> { return this.patch(`/outlets/${id}`, data); }
  async setOutletOperatingHours(id: string, hours: OperatingHours[]): Promise<void> { return this.patch(`/outlets/${id}/hours`, hours); }
  async setOutletTaxRules(id: string, rules: TaxRule[]): Promise<void> { return this.patch(`/outlets/${id}/tax-rules`, rules); }

  // ── Menu (Owner / Manager) ──
  async getMenuItems(): Promise<MenuItem[]> { return this.get('/menu/items'); }
  async createMenuItem(data: MenuItemCreate): Promise<MenuItem> { return this.post('/menu/items', data); }
  async updateMenuItem(id: string, data: MenuItemUpdate): Promise<MenuItem> { return this.patch(`/menu/items/${id}`, data); }
  async assignItemToOutlets(itemId: string, outletIds: string[]): Promise<void> { return this.post(`/menu/items/${itemId}/outlets`, { outlet_ids: outletIds }); }

  // ── Recipe/BOM (Owner) ──
  async getRecipes(): Promise<Recipe[]> { return this.get('/recipes'); }
  async createRecipe(data: RecipeCreate): Promise<Recipe> { return this.post('/recipes', data); }
  async updateRecipe(id: string, data: RecipeUpdate): Promise<Recipe> { return this.patch(`/recipes/${id}`, data); }

  // ── Staff (Owner / Manager) ──
  async getStaff(outletId?: string): Promise<Staff[]> { return this.get('/users', { outlet_id: outletId }); }
  async createStaff(data: StaffCreate): Promise<Staff> { return this.post('/users', data); }
  async updateStaff(id: string, data: StaffUpdate): Promise<Staff> { return this.patch(`/users/${id}`, data); }
  async deactivateStaff(id: string): Promise<void> { return this.delete(`/users/${id}`); }

  // ── Shifts (Manager) ──
  async getShifts(outletId: string, startDate: string, endDate: string): Promise<Shift[]> {
    return this.get('/shifts', { outlet_id: outletId, start_date: startDate, end_date: endDate });
  }
  async createShift(data: ShiftCreate): Promise<Shift> { return this.post('/shifts', data); }
  async assignStaffToShift(shiftId: string, staffIds: string[]): Promise<void> {
    return this.post(`/shifts/${shiftId}/assign`, { staff_ids: staffIds });
  }

  // ── Floor & Tables (Manager) ──
  async getFloors(outletId: string): Promise<Floor[]> { return this.get('/floors', { outlet_id: outletId }); }
  async createFloor(data: FloorCreate): Promise<Floor> { return this.post('/floors', data); }
  async updateFloor(id: string, data: FloorUpdate): Promise<Floor> { return this.patch(`/floors/${id}`, data); }
  async getTables(floorId: string): Promise<Table[]> { return this.get('/tables', { floor_id: floorId }); }
  async updateTableStatus(tableId: string, status: TableStatus): Promise<void> {
    return this.patch(`/tables/${tableId}`, { status });
  }
  async forceCloseTable(tableId: string, reason: string): Promise<void> {
    return this.post(`/tables/${tableId}/force-close`, { reason });
  }

  // ── Inventory (Store Keeper / Manager) ──
  async getInventoryItems(outletId: string): Promise<InventoryItem[]> { return this.get('/inventory', { outlet_id: outletId }); }
  async createGrn(data: GrnCreate): Promise<Grn> { return this.post('/inventory/grn', data); }
  async getGrns(outletId: string): Promise<Grn[]> { return this.get('/inventory/grn', { outlet_id: outletId }); }
  async createStockCount(outletId: string): Promise<StockCount> { return this.post('/stock-counts', { outlet_id: outletId }); }
  async submitStockCount(countId: string, lines: StockCountLine[]): Promise<void> {
    return this.post(`/stock-counts/${countId}/submit`, { lines });
  }
  async reviewVariance(countId: string, adjustments: VarianceAdjustment[]): Promise<void> {
    return this.post(`/stock-counts/${countId}/variance-review`, { adjustments });
  }
  async recordWastage(data: WastageCreate): Promise<Wastage> { return this.post('/inventory/wastage', data); }
  async getLowStockAlerts(outletId: string): Promise<LowStockAlert[]> { return this.get('/inventory/low-stock', { outlet_id: outletId }); }

  // ── Stock Transfers (Manager) ──
  async getTransfers(outletId?: string): Promise<Transfer[]> { return this.get('/inventory/transfers', { outlet_id: outletId }); }
  async createTransfer(data: TransferCreate): Promise<Transfer> { return this.post('/inventory/transfers', data); }
  async dispatchTransfer(id: string): Promise<void> { return this.post(`/inventory/transfers/${id}/dispatch`); }
  async receiveTransfer(id: string, receivedQty: Record<string, number>): Promise<void> {
    return this.post(`/inventory/transfers/${id}/receive`, { received_qty: receivedQty });
  }

  // ── Finance (Owner / Accountant) ──
  async getRevenueReport(start: string, end: string, scope: 'all' | 'outlet', outletId?: string): Promise<RevenueReport> {
    return this.get('/finance/revenue', { start, end, scope, outlet_id: outletId });
  }
  async getExpenseReport(start: string, end: string): Promise<ExpenseReport> {
    return this.get('/finance/expenses', { start, end });
  }
  async createExpense(data: ExpenseCreate): Promise<Expense> { return this.post('/finance/expenses', data); }
  async getTaxReport(period: string): Promise<TaxReport> { return this.get('/finance/tax', { period }); }
  async getRefundReport(start: string, end: string): Promise<RefundReport> {
    return this.get('/finance/refunds', { start, end });
  }
  async recordSalary(data: SalaryRecord): Promise<void> { return this.post('/finance/salary', data); }
  async getSupplierPayments(): Promise<SupplierPayment[]> { return this.get('/finance/supplier-payments'); }
  async markInvoicePaid(invoiceId: string, data: PaymentRecord): Promise<void> {
    return this.post(`/finance/supplier-payments/${invoiceId}/pay`, data);
  }

  // ── Audit (Owner / Auditor) ──
  async getAuditEvents(params: AuditQuery): Promise<Paginated<AuditEvent>> {
    return this.get('/audit/events', params);
  }
  async getAuditSummary(start: string, end: string): Promise<AuditSummary> {
    return this.get('/audit/summary', { start, end });
  }

  // ── Approvals (Manager) ──
  async getApprovalQueue(): Promise<ApprovalItem[]> { return this.get('/manager/approval-queue'); }
  async approveItem(itemId: string, action: 'approve' | 'reject', reason?: string): Promise<void> {
    return this.post(`/manager/approval-queue/${itemId}`, { action, reason });
  }

  // ── EOD (Manager) ──
  async getEodStatus(outletId: string): Promise<EodStatus> { return this.get('/eod/status', { outlet_id: outletId }); }
  async triggerEod(outletId: string): Promise<EodReport> { return this.post('/eod/run', { outlet_id: outletId }); }
  async signOffEod(reportId: string, note: string): Promise<void> { return this.post(`/eod/${reportId}/sign-off`, { note }); }

  // ── Orders ──
  async getOrders(params: OrderQuery): Promise<Paginated<Order>> { return this.get('/orders', params); }
  async getOrder(id: string): Promise<Order> { return this.get(`/orders/${id}`); }

  // ── Kitchen Monitor (Manager) ──
  async getKitchenQueue(outletId: string): Promise<KitchenQueue> { return this.get('/kitchen/queue', { outlet_id: outletId }); }

  // ── Rider Performance (Manager) ──
  async getRiderMetrics(outletId: string, start: string, end: string): Promise<RiderMetrics> {
    return this.get('/rider/metrics', { outlet_id: outletId, start, end });
  }

  // Private helpers
  private async get(path: string, params?: Record<string, any>) { /* ... */ }
  private async post(path: string, body?: any) { /* ... */ }
  private async patch(path: string, body?: any) { /* ... */ }
  private async delete(path: string) { /* ... */ }
}
```

### 3.5 Server Component Pattern

Every page under `(dashboard)/` that needs data MUST use Server Components with direct API calls:

```typescript
// Example: src/app/(dashboard)/finance/page.tsx
import { cookies } from 'next/headers';
import { DashboardApi } from '@/lib/api';
import FinanceOverview from '@/components/finance/FinanceOverview';

export default async function FinancePage() {
  const token = cookies().get('access_token')?.value;
  if (!token) return <div>Unauthorized</div>;

  const api = new DashboardApi(token);

  // Parallel data fetching
  const [revenue, expenses, tax] = await Promise.all([
    api.getRevenueReport(/* ... */).catch(() => null),
    api.getExpenseReport(/* ... */).catch(() => null),
    api.getTaxReport(/* ... */).catch(() => null),
  ]);

  return <FinanceOverview revenue={revenue} expenses={expenses} tax={tax} />;
}
```

**Do NOT** use `useEffect` + `fetch` in Server Components. Use Client Components only for interactive UI (forms, modals, real-time subscriptions).

### 3.6 Sidebar Navigation (Role-Conditional)

Update `src/components/layout/Sidebar.tsx` to conditionally render nav items based on role:

```typescript
const NAV_GROUPS: Record<string, NavGroup[]> = {
  owner: [
    { label: 'Overview', items: [{ label: 'Dashboard', href: '/home', icon: LayoutDashboard }, { label: 'Outlets', href: '/outlets', icon: Store }] },
    { label: 'Operations', items: [{ label: 'Orders', href: '/orders', icon: ShoppingCart }, { label: 'Menu', href: '/menu', icon: Utensils }, { label: 'Staff', href: '/users', icon: Users }] },
    { label: 'Finance', items: [{ label: 'Finance', href: '/finance', icon: DollarSign }, { label: 'Ledger', href: '/finance/ledger', icon: BookOpen }, { label: 'Tax', href: '/finance/tax', icon: FileText }] },
    { label: 'Inventory', items: [{ label: 'Inventory', href: '/inventory', icon: Package }, { label: 'Purchase Orders', href: '/inventory/purchase-orders', icon: ClipboardList }] },
    { label: 'Audit', items: [{ label: 'Audit Logs', href: '/audit', icon: Shield }, { label: 'Priority Flags', href: '/audit/flags', icon: AlertTriangle }] },
    { label: 'System', items: [{ label: 'Settings', href: '/settings', icon: Settings }, { label: 'Compliance', href: '/compliance', icon: CheckCircle }] },
  ],
  outlet_manager: [
    { label: 'Overview', items: [{ label: 'Dashboard', href: '/home', icon: LayoutDashboard }, { label: 'Manager View', href: '/manager', icon: Briefcase }] },
    { label: 'Operations', items: [{ label: 'Orders', href: '/orders', icon: ShoppingCart }, { label: 'Approvals', href: '/approvals', icon: CheckCircle }, { label: 'Floor', href: '/floor', icon: Map }] },
    { label: 'Inventory', items: [{ label: 'Inventory', href: '/inventory', icon: Package }, { label: 'Stock Take', href: '/inventory/stock-take', icon: ClipboardList }] },
    { label: 'Staff', items: [{ label: 'Staff', href: '/staff', icon: Users }, { label: 'Shifts', href: '/staff/shifts', icon: Calendar }] },
    { label: 'End of Day', items: [{ label: 'EOD', href: '/eod', icon: CalendarCheck }] },
    { label: 'System', items: [{ label: 'Settings', href: '/settings', icon: Settings }] },
  ],
  // ... etc for each role
};
```

---

## 4. Backend API — Completeness Matrix

### 4.1 Routes That Exist (Verified)

| Route | File | Audit Logging | Status |
|-------|------|---------------|--------|
| `POST /auth/login` | `apps/api/src/routes/auth/index.ts` | — | ✅ |
| `POST /auth/refresh` | `apps/api/src/routes/auth/index.ts` | — | ✅ |
| `GET /auth/me` | `apps/api/src/routes/auth/index.ts` | — | ✅ |
| `GET /dashboard/kpis` | `apps/api/src/routes/dashboard/index.ts` | — | ✅ |
| `GET /orders` | `apps/api/src/routes/orders/index.ts` | — | ✅ |
| `GET /orders/active` | `apps/api/src/routes/orders/index.ts` | — | ✅ |
| `GET /orders/:id` | `apps/api/src/routes/orders/index.ts` | — | ✅ |
| `POST /orders/:id/void` | `apps/api/src/routes/orders/index.ts` | `order:voided` | ✅ |
| `POST /orders/:id/cancel` | `apps/api/src/routes/orders/cancel.ts` | `order:cancelled` | ✅ |
| `POST /orders/:id/refund` | `apps/api/src/routes/orders/refund.ts` | `order:refunded` / `order:refunded.cross_tender` | ✅ |
| `POST /orders/:id/reprint` | `apps/api/src/routes/orders/receipt-reprint.ts` | `receipt:reprinted` | ✅ |
| `POST /cash-drawer/pay-in` | `apps/api/src/routes/cash/pay-in.ts` | `cash:payin` | ✅ |
| `POST /cash-drawer/pay-out` | `apps/api/src/routes/cash/pay-out.ts` | `cash:payout` | ✅ |
| `POST /cash-drawer/float-drop` | `apps/api/src/routes/cash/float-drop.ts` | `cash:float_drop` | ⚠️ Verify |
| `POST /cash-drawer/no-sale` | `apps/api/src/routes/cash/no-sale.ts` | `cash:no_sale` | ⚠️ Verify |
| `POST /eod/run` | `apps/api/src/routes/eod/index.ts` | `eod:initiated` | ✅ |
| `POST /eod/:id/sign-off` | `apps/api/src/routes/eod/index.ts` | `eod:signed_off` | ✅ |
| `POST /eod/:id/reopen` | `apps/api/src/routes/eod/index.ts` | `eod:reopened` | ✅ |
| `POST /menu/items/:id/86` | `apps/api/src/routes/menu/item-86.ts` | `item:86_triggered` | ⚠️ Verify |
| `POST /menu/items/:id/un-86` | `apps/api/src/routes/menu/item-86.ts` | `item:86_reverted` | ⚠️ Verify |
| `POST /elevation-tokens` | `apps/api/src/routes/elevation-tokens/index.ts` | `elevation_token.issued` | ✅ |
| `POST /elevation-tokens/:id/consume` | `apps/api/src/routes/elevation-tokens/index.ts` | `elevation_token.consumed` | ✅ |
| `GET /elevation-tokens/active` | `apps/api/src/routes/elevation-tokens/index.ts` | — | ✅ |
| `POST /inventory/transfers` | `apps/api/src/routes/inventory/transfers.ts` | `stock:transfer_dispatched` | ✅ |
| `POST /inventory/transfers/:id/dispatch` | `apps/api/src/routes/inventory/transfers.ts` | `stock:transfer_dispatched` | ✅ |
| `POST /inventory/transfers/:id/receive` | `apps/api/src/routes/inventory/transfers.ts` | `stock:transfer_received` | ✅ |
| `POST /inventory/transfers/:id/dispute` | `apps/api/src/routes/inventory/transfers.ts` | `stock:transfer_disputed` | ✅ |
| `POST /aggregator/ingest` | `apps/api/src/routes/aggregator/index.ts` | `aggregator:order_ingested` | ✅ |
| `GET /audit/events` | `apps/api/src/routes/compliance/index.ts` | — | ✅ |

### 4.2 Routes That Need Creation

| Route | Method | Handler File | Description | Priority |
|-------|--------|--------------|-------------|----------|
| `/outlets` | GET, POST, PATCH, DELETE | `apps/api/src/routes/outlets/index.ts` | Branch CRUD, operating hours, tax rules | 🔴 P0 |
| `/floors` | GET, POST, PATCH, DELETE | `apps/api/src/routes/floors/index.ts` | Floor layout CRUD | 🔴 P0 |
| `/tables` | GET, PATCH | `apps/api/src/routes/tables/index.ts` | Table status, force-close | 🔴 P0 |
| `/kitchen/queue` | GET | `apps/api/src/routes/kitchen/queue.ts` | Per-station ticket queue | 🟡 P1 |
| `/kitchen/status` | PATCH | `apps/api/src/routes/kitchen/status.ts` | Update item status | 🟡 P1 |
| `/shifts` | GET, POST, PATCH, DELETE | `apps/api/src/routes/shifts/index.ts` | Shift scheduling | 🔴 P0 |
| `/shifts/:id/assign` | POST | `apps/api/src/routes/shifts/index.ts` | Staff assignment to shift | 🔴 P0 |
| `/inventory` | GET | `apps/api/src/routes/inventory/index.ts` | Stock levels | 🔴 P0 |
| `/inventory/grn` | GET, POST | `apps/api/src/routes/inventory/grn.ts` | Goods Received Note | 🟡 P1 |
| `/inventory/wastage` | POST | `apps/api/src/routes/inventory/wastage.ts` | Wastage logging | 🟡 P1 |
| `/inventory/low-stock` | GET | `apps/api/src/routes/inventory/low-stock.ts` | Low stock alerts | 🟡 P1 |
| `/finance/revenue` | GET | `apps/api/src/routes/finance/revenue.ts` | Revenue reports | 🔴 P0 |
| `/finance/expenses` | GET, POST | `apps/api/src/routes/finance/expenses.ts` | Expense records | 🔴 P0 |
| `/finance/tax` | GET | `apps/api/src/routes/finance/tax.ts` | Tax reports | 🔴 P0 |
| `/finance/refunds` | GET | `apps/api/src/routes/finance/refunds.ts` | Refund impact | 🟡 P1 |
| `/finance/salary` | POST | `apps/api/src/routes/finance/salary.ts` | Salary disbursement log | 🟡 P2 |
| `/finance/supplier-payments` | GET, POST | `apps/api/src/routes/finance/supplier-payments.ts` | Supplier invoice payments | 🟡 P1 |
| `/recipes` | GET, POST, PATCH | `apps/api/src/routes/recipes/index.ts` | BOM builder | 🟡 P1 |
| `/audit/events` | GET | `apps/api/src/routes/audit/index.ts` | Audit log query (already exists via compliance) | ✅ |
| `/audit/summary` | GET | `apps/api/src/routes/audit/summary.ts` | Audit summary metrics | 🟡 P1 |
| `/rider/deliveries` | GET, PATCH | `apps/api/src/routes/rider/deliveries.ts` | Rider delivery list & status update | 🔴 P0 |
| `/rider/metrics` | GET | `apps/api/src/routes/rider/metrics.ts` | Rider performance metrics | 🟡 P1 |

### 4.3 Middleware That Must Be Implemented

| Middleware | File | Logic | Priority |
|------------|------|-------|----------|
| **Self-Approval Guard** | `apps/api/src/middleware/self-approval.ts` | On all approval endpoints: if `actor_id == approver_id`, reject with 403 and log `self_approval_blocked` | 🔴 P0 |
| **Elevation Token Validator** | `apps/api/src/middleware/elevation-token.ts` | Check token exists, not expired, not consumed, scope matches action, session matches | 🔴 P0 |
| **Edit Lock Manager** | `apps/api/src/middleware/edit-lock.ts` | Acquire: insert `edit_locks` with 60s TTL. Release: delete on order save. Auto-expire: cron job or DB TTL. Takeover: request + notify current holder | 🔴 P0 |
| **Order Version Check** | `apps/api/src/middleware/version-check.ts` | On order writes: reject if `incoming_version != db_version` with 409 conflict | 🔴 P0 |
| **Blind Count Enforcement** | `apps/api/src/middleware/blind-count.ts` | On stock count entry API: exclude `system_qty` from response | 🟡 P1 |
| **Refund Tender Matching** | `apps/api/src/middleware/refund-tender.ts` | Verify refund method matches original payment; if different, require cross-tender flow | 🔴 P0 |
| **Cross-Tender Dual Approval** | `apps/api/src/middleware/cross-tender-approval.ts` | Require two distinct `approver_id`s in refund payload for cross-tender | 🔴 P0 |
| **No-Sale Rate Limiter** | `apps/api/src/middleware/no-sale-limiter.ts` | Count per shift; >3 requires elevation; >5 avg over 7 days → alert owner | 🟡 P1 |
| **EOD Prerequisite Validator** | `apps/api/src/middleware/eod-prereq.ts` | Before EOD trigger: verify all shifts closed, all aggregator orders ingested/deferred | 🔴 P0 |
| **Item 86 Event Bus** | `apps/api/src/middleware/item-86-bus.ts` | On 86/un-86: publish event to Socket.io room `branch:{outlet_id}` within 2 seconds | 🔴 P0 |
| **WAC Snapshot on Movement** | `apps/api/src/middleware/wac-snapshot.ts` | On every inventory movement: capture current WAC and store in `wac_snapshot` column | 🟡 P1 |

---

## 5. Database Schema — Final Verification

### 5.1 Tables That Exist (Verified in Schema Files)

| Table | Schema File | Status |
|-------|-------------|--------|
| `elevation_tokens` | `packages/db/src/schema/operational-logs.ts` | ✅ |
| `edit_locks` | `packages/db/src/schema/operational-logs.ts` | ✅ |
| `eod_blockers` | `packages/db/src/schema/operational-logs.ts` | ✅ |
| `void_logs` | `packages/db/src/schema/operational-logs.ts` | ✅ |
| `cancel_logs` | `packages/db/src/schema/operational-logs.ts` | ✅ |
| `refund_logs` | `packages/db/src/schema/operational-logs.ts` | ✅ |
| `reprint_logs` | `packages/db/src/schema/operational-logs.ts` | ✅ |
| `grn_records` | `packages/db/src/schema/operational-logs.ts` | ✅ |
| `stock_counts` | `packages/db/src/schema/stock-count.ts` | ✅ |
| `stock_count_lines` | `packages/db/src/schema/stock-count.ts` | ✅ |
| `stock_count_variances` | `packages/db/src/schema/stock-count.ts` | ✅ |
| `cash_movements` | `packages/db/src/schema/cash-management.ts` | ✅ |
| `z_reports` | `packages/db/src/schema/cash-management.ts` | ✅ |
| `item_86_events` | Migration `0010_phase8_aggregator_item86.sql` | ✅ |

### 5.2 Missing Columns on Existing Tables

Verify these columns exist. If not, add via migration:

| Table | Column | Type | Reason |
|-------|--------|------|--------|
| `orders` | `local_order_id` | `TEXT` | Offline `OFF-*` ID for traceability (§19.2) |
| `orders` | `version` | `INTEGER NOT NULL DEFAULT 1` | Optimistic locking (§12.9) |
| `orders` | `edit_lock_holder` | `UUID` | Current edit lock user (§12.9) |
| `orders` | `edit_lock_expires` | `TIMESTAMP` | Edit lock expiry (§12.9) |
| `inventory_movements` | `wac_snapshot` | `NUMERIC(14,4)` | WAC at transaction time (§7.12) |
| `grn_records` | `wac_at_grn` | `NUMERIC(14,4)` | WAC used for this GRN (§7.12) |
| `audit_logs` | `terminal_id` | `UUID` | Terminal where action occurred |
| `audit_logs` | `session_id` | `UUID` | Session context |

### 5.3 Indexes to Add

```sql
-- For audit log queries (heavily filtered)
CREATE INDEX idx_audit_logs_tenant_outlet_action ON audit_logs(tenant_id, outlet_id, action, created_at DESC);
CREATE INDEX idx_audit_logs_actor ON audit_logs(actor_id, created_at DESC);

-- For order lookups
CREATE INDEX idx_orders_outlet_status ON orders(outlet_id, status, created_at DESC);
CREATE INDEX idx_orders_local_id ON orders(local_order_id) WHERE local_order_id IS NOT NULL;

-- For inventory
CREATE INDEX idx_inventory_movements_item_wac ON inventory_movements(item_id, created_at DESC);

-- For cash drawer
CREATE INDEX idx_cash_movements_session ON cash_movements(session_id, created_at DESC);

-- For elevation tokens
CREATE INDEX idx_elevation_tokens_session ON elevation_tokens(session_id, expires_at);
```

---

## 6. Flutter Mobile Apps — Completion Roadmap

### 6.1 Remaining Screens by Role (With Exact Specifications)

#### Waiter App (`apps/mobile/lib/features/waiter/`)

| Screen | File | Spec | Priority |
|--------|------|------|----------|
| **Order Creation Sheet** | `waiter_order_creation_sheet.dart` | Bottom sheet: category tabs → item grid → size toggles S/M/L/XL → modifier chips → add-on list → notes field → quantity stepper → "Add to Order" CTA. PKR formatting. Grey out 86'd items. | 🔴 P0 |
| **Table Seating Dialog** | `waiter_table_seating_dialog.dart` | Dialog: covers input (1–20), customer name (optional), "Seat & Create Order" | 🔴 P0 |
| **Send to Kitchen** | (integrated in OrderCreationSheet) | On order submission: POST `/orders` with `station_routing: true`. Show confirmation toast. | 🔴 P0 |
| **Table Transfer Dialog** | `waiter_table_transfer_dialog.dart` | Dialog: source table (pre-filled) → target table picker (only Available tables) → "Transfer" CTA → PATCH `/tables/{target_id}` with `current_order_id` | 🟡 P1 |
| **Table Merge Dialog** | `waiter_table_merge_dialog.dart` | Dialog: select second table → preview combined order items → "Merge" CTA → POST `/tables/merge` | 🟡 P1 |
| **Bill Request** | (integrated in FloorScreen) | Tap occupied table → "Request Bill" action → POST `/tables/{id}/bill-request` → notify cashier via Socket.io | 🟡 P1 |
| **Bill Split Dialog** | `waiter_bill_split_dialog.dart` | Dialog: show line items with checkboxes per split → "Create Split" → generates sub-orders for cashier | 🟡 P2 |
| **Cleaning Requested** | (integrated in FloorScreen) | Long-press occupied table → "Mark Cleaning" → PATCH `/tables/{id}` `status: cleaning` | 🟡 P1 |
| **Edit Lock Banner** | (widget) | When table order has `editLockHolder != null`: show amber banner "Cashier {name} is editing. Request takeover?" → POST `/orders/{id}/edit-lock/takeover` | 🟡 P1 |
| **Item 86 Alert** | (widget) | Listen to Socket.io `item:86` events. Grey out affected items in catalog. Show toast: "{item} is out of stock." | 🔴 P0 |
| **Cart Conflict Warning** | (widget) | If item in cart goes 86'd while ordering: show blocking dialog "{item} just went out of stock — remove or substitute?" | 🟡 P1 |

#### Rider App (`apps/mobile/lib/features/rider/`)

| Screen | File | Spec | Priority |
|--------|------|------|----------|
| **Delivery Detail Screen** | `rider_delivery_detail_screen.dart` | Show: order number, customer name, phone (tappable to dial), address (tappable to open maps), order items summary, COD amount (if `isCod`), special notes. "Accept" / "Decline" buttons for Assigned status. | 🔴 P0 |
| **Status Update Flow** | (integrated in DeliveryDetail) | Status buttons: Accepted → Picked Up → On Route → Delivered / Failed. Each transition calls PATCH `/rider/deliveries/{id}` with new status. | 🔴 P0 |
| **COD Collection Dialog** | `rider_cod_dialog.dart` | On "Delivered" for COD order: input cash collected → confirm → PATCH with `collected_cash`. | 🔴 P0 |
| **Failed Delivery Dialog** | `rider_failed_dialog.dart` | On "Failed": reason picker (`unreachable`, `wrong_address`, `customer_refused`, `other`) + notes → PATCH with `status: failed`, `failure_reason`. | 🔴 P0 |
| **Customer Call Button** | (integrated in DeliveryDetail) | `IconButton` with `Icons.phone` → `url_launcher` tel:+{phone} | 🟡 P1 |

#### Manager Mobile (`apps/mobile/lib/features/manager/`)

| Screen | File | Spec | Priority |
|--------|------|------|----------|
| **KPI Cards on Dashboard** | (update `manager_dashboard_screen.dart`) | Revenue today (PKR), order count, voids count, cash variance. Real-time via API or Socket.io. | 🔴 P0 |
| **EOD Trigger Screen** | `manager_eod_screen.dart` | Show prerequisite status (all shifts closed? aggregator resolved?). "Run EOD" button → POST `/eod/run` → show Z-report preview → "Sign Off" → POST `/eod/{id}/sign-off` | 🔴 P0 |
| **Item 86 History** | `manager_86_history_screen.dart` | List of 86 events: item name, station, triggered by, triggered at, reversed by, reversed at. Filter by date range. | 🟡 P1 |
| **Low Stock Alerts** | `manager_low_stock_screen.dart` | List of items below reorder level: item name, current qty, reorder level, last GRN date. Push notification integration. | 🟡 P1 |

#### Owner Mobile (`apps/mobile/lib/features/owner/`)

| Screen | File | Spec | Priority |
|--------|------|------|----------|
| **Multi-Branch Overview** | (update `owner_overview_screen.dart`) | Horizontal scroll of branch cards: branch name, status (open/closed), today's revenue, active orders. Tap to expand detail. | 🔴 P0 |
| **Financial Summary** | `owner_finance_summary_screen.dart` | Branch-wise P&L: revenue, COGS, gross profit, expenses, net profit. Period picker (today/7d/30d). | 🔴 P0 |

#### Kitchen App (`apps/mobile/lib/features/kitchen/`)

| Screen | File | Spec | Priority |
|--------|------|------|----------|
| **Real Ticket Queue** | (update `kitchen_queue_screen.dart`) | Fetch from `/kitchen/queue?station_id={id}`. Cards per ticket: order number, items for this station, elapsed timer (mm:ss), special notes. Large buttons: "Start" (Preparing), "Ready", "Served". | 🔴 P0 |
| **Elapsed Timer** | (widget) | `Timer` widget per ticket: starts at ticket creation time, updates every second. Turns red after SLA threshold. | 🔴 P0 |
| **Sound Alerts** | (service) | `audioplayers` package. Play sound on new ticket arrival and when item marked Ready. | 🟡 P1 |
| **86 Button per Item** | (integrated in QueueScreen) | Each item row has "86" button → confirmation dialog → POST `/menu/items/{id}/86` → grey out item system-wide | 🔴 P0 |

### 6.2 API Integration Checklist

Every screen must use the exact API endpoint. No mock data in production.

```dart
// Example: lib/core/services/api_service.dart additions

// ── Waiter ──
Future<OrderModel> createOrder(Map<String, dynamic> data) async {
  final res = await _dio.post('/orders', data: data);
  return OrderModel.fromJson(res.data as Map<String, dynamic>);
}

Future<void> transferTable(String fromTableId, String toTableId) async {
  await _dio.post('/tables/transfer', data: {'from': fromTableId, 'to': toTableId});
}

Future<void> mergeTables(String tableA, String tableB) async {
  await _dio.post('/tables/merge', data: {'tables': [tableA, tableB]});
}

// ── Kitchen ──
Future<List<KitchenTicket>> getKitchenQueue(String stationId) async {
  final res = await _dio.get('/kitchen/queue', queryParameters: {'station_id': stationId});
  return (res.data['tickets'] as List).map((e) => KitchenTicket.fromJson(e)).toList();
}

Future<void> updateItemStatus(String ticketId, String itemId, String status) async {
  await _dio.patch('/kitchen/queue/$ticketId/items/$itemId', data: {'status': status});
}

// ── Manager ──
Future<void> triggerEod(String outletId) async {
  await _dio.post('/eod/run', data: {'outlet_id': outletId});
}

Future<List<Item86Event>> getItem86History(String outletId) async {
  final res = await _dio.get('/menu/items/86/history', queryParameters: {'outlet_id': outletId});
  return (res.data['events'] as List).map((e) => Item86Event.fromJson(e)).toList();
}

// ── Owner ──
Future<List<BranchStatus>> getBranchStatus() async {
  final res = await _dio.get('/outlets/status');
  return (res.data['branches'] as List).map((e) => BranchStatus.fromJson(e)).toList();
}
```

---

## 7. POS Desktop — Completion Roadmap

### 7.1 Exact Layout Implementation (DESIGN_GUIDE.md §6)

The POS MUST implement the three-column grid:

```tsx
// src/renderer/App.tsx structure
<div className="h-screen flex flex-col">
  {/* §6.1 Header */}
  <PosHeader />

  {/* Main three-column workspace */}
  <div className="flex-1 flex overflow-hidden">
    {/* §6.2 Left column — Order Workspace */}
    <OrderWorkspace className="w-[400px] flex-shrink-0" />

    {/* §6.3 Center/Right — Catalog */}
    <CatalogGrid className="flex-1" />
  </div>

  {/* §6.4 Footer Status Bar */}
  <PosFooter />
</div>
```

### 7.2 Header Bar (`PosHeader`)

| Element | Position | Action |
|---------|----------|--------|
| Brand mark (flame icon) + "DineOS POS" | Left | — |
| Global search input | Center | `Ctrl+K` shortcut. Filters catalog items. Placeholder: "Search item by name or code..." |
| Table View button | Right | Opens Table Inquiry Modal |
| Order Inquiry button | Right | Opens Order Inquiry Modal |
| Theme toggle (moon/sun) | Right | Toggles `.dark` class on root. Persists to `localStorage`. |

### 7.3 Order Workspace (`OrderWorkspace`)

| Element | Spec |
|---------|------|
| **Tabs** | `Order List` \| `Customer` (underline/pill active state) |
| **Order type** | Segmented control: `Dine In` \| `Takeaway` \| `Delivery` (active = primary color) |
| **Table selector** | Dropdown showing available tables with seat count badge |
| **Line items table** | Columns: Item, Qty (stepper −/+), Price, Total. Remove = trash icon (danger color) |
| **Notes** | "Add Note" affordance → inline text input |
| **Summary** | Subtotal; Discount (percent input → computed); Tax line (GST 5–6%); |
| **Total bill** | **24–28px semibold, success color** (#28A745 light / #22C55E dark) |
| **Place Order CTA** | Full-width primary button with cart icon |
| **Table status cards** | Four compact cards: Available (green), Occupied (amber), Unpaid (red), Reserved (blue) |

### 7.4 Catalog Grid (`CatalogGrid`)

| Element | Spec |
|---------|------|
| **Quick items** | Horizontal scroll chips: water, cola, etc. with price |
| **Categories** | Horizontal tabs: PIZZA, BURGER, etc. + Filter action |
| **Product grid** | Card per item: name, image, size toggles S/M/L/XL (default S selected = primary), price per size |

### 7.5 Footer Status Bar (`PosFooter`)

| Element | Spec |
|---------|------|
| Date | `09-Apr-2026 Thursday` format |
| Time | Live clock |
| Shift label | "Morning Shift" / "Night Shift" |
| Cashier name | Current user name |
| Total Bills count | Orders processed this shift |
| Online indicator | Green dot + "Online" / Amber dot + "Offline — {N} pending sync" |

### 7.6 Modals (DESIGN_GUIDE.md §7)

All modals: scrim overlay (rgba(0,0,0,0.5)), rounded surface (12px radius), close affordance (X or Escape), keyboard focus trap.

| Modal | Trigger | Contents | API |
|-------|---------|----------|-----|
| **Table Inquiry** | Header "Table View" button | Search by number, floor sections, table cards with status color border + seat count + status label | `GET /tables` |
| **Order Inquiry** | Header "Order Inquiry" button | Filters row (date range, order type, status badges), columns: Order No., Type, Table, Customer, Amount, Status, Time. Status badges: Completed=green, On the way=blue, Cancelled=red | `GET /orders` |
| **Order Inquiry Filters (Advanced)** | Filter button in Order Inquiry | From/To date, Status dropdown, Table dropdown, Customer search, Min/Max amount. Reset (outline) + Apply (primary) buttons | — |
| **Order Details** | Click row in Order Inquiry | Two columns: Order info (metadata list) + Order items (line table + subtotal + discount + tax + **total in success**). Actions: Print (primary outline), Close | `GET /orders/{id}` |
| **Cash Drawer** | Menu or shortcut | Tabs: Pay-In, Pay-Out, Float Drop, No-Sale. Each has amount input, category picker, reason, manager elevation PIN field | `POST /cash-drawer/*` |
| **Blind Cash Close** | Shift close flow | Cashier counts drawer WITHOUT seeing expected amount. Input fields for each denomination. Submit → system reveals variance | `POST /shifts/{id}/close` |
| **Split Bill** | Order action | Multiple tender component rows. Enforce `sum(tenders) == grand_total`. Validation error if mismatch | `POST /orders/{id}/split` |

### 7.7 Workflow Screens

| Screen | Trigger | Backend API | Audit Action |
|--------|---------|-------------|--------------|
| **Void** | Remove pre-kitchen item | `POST /orders/{id}/void` | `order:voided` |
| **Cancel** | Terminate post-kitchen order | `POST /orders/{id}/cancel` | `order:cancelled` |
| **Refund** | Post-payment refund | `POST /orders/{id}/refund` | `order:refunded` |
| **Cross-Tender Refund** | Refund to different tender | `POST /orders/{id}/refund/cross-tender` | `order:refunded.cross_tender` |
| **Discount** | Apply discount | Inline in order workspace. If > max%, trigger elevation token | `order:discounted` |
| **Hold/Resume** | Park active order | `POST /orders/{id}/hold`, `POST /orders/{id}/resume` | `order:held`, `order:resumed` |
| **Receipt Reprint** | Reprint from Order Details | `POST /orders/{id}/reprint` | `receipt:reprinted` |

### 7.8 Offline Mode

| Behavior | Implementation |
|----------|----------------|
| Visual indicator | Fixed amber banner at top: "Offline — {N} orders queued for sync" (non-dismissable) |
| Order creation | Store in local SQLite (Electron `better-sqlite3`). Generate ID: `OFF-{BranchCode}-{TerminalId}-{UUIDv4}` |
| Sync on reconnect | Background worker: push queued orders → `POST /orders` with `offline_id` header. On success, update local record. |
| Conflict resolution | If server rejects (version conflict), show modal: "Another user updated this order. Review changes and resubmit." |

---

## 8. Security & Compliance Middleware

### 8.1 Implementation Order for Middleware

These MUST be implemented in this order because later middleware depends on earlier ones:

1. **Order Version Check** (no dependencies)
2. **Edit Lock Manager** (no dependencies)
3. **Elevation Token Validator** (no dependencies)
4. **Self-Approval Guard** (no dependencies)
5. **Refund Tender Matching** (depends on Elevation Token for cross-tender)
6. **Cross-Tender Dual Approval** (depends on Self-Approval + Elevation Token)
7. **No-Sale Rate Limiter** (no dependencies)
8. **EOD Prerequisite Validator** (no dependencies)
9. **Item 86 Event Bus** (no dependencies)
10. **WAC Snapshot** (no dependencies)
11. **Blind Count Enforcement** (no dependencies)

### 8.2 Middleware Registration

In `apps/api/src/index.ts` (or main server file), register in this EXACT order:

```typescript
app.use(auditHook);          // Log all mutating requests
app.use(authMiddleware);     // JWT validation
app.use(roleMiddleware);     // RBAC checks
app.use(elevationTokenValidator); // Validate elevation tokens on protected routes
app.use(selfApprovalGuard);  // Block actor == approver
app.use(versionCheck);       // Optimistic locking on order writes
app.use(editLockManager);    // Acquire/release locks
app.use(blindCountEnforcement); // Hide system qty during counts
// Route-specific middleware applied per route
```

---

## 9. Implementation Order (Sprint Plan)

### Sprint 1: Foundation (Week 1)
**Goal:** Fix everything that blocks all other work.

| # | Task | Owner | Files |
|---|------|-------|-------|
| 1.1 | Update `web-dashboard/tailwind.config.js` + `globals.css` with DESIGN_GUIDE.md tokens | Web | `tailwind.config.js`, `globals.css` |
| 1.2 | Create `web-dashboard/src/lib/rbac.ts` with route guards | Web | `rbac.ts`, `middleware.ts` |
| 1.3 | Create `web-dashboard/src/lib/api.ts` typed client | Web | `api.ts` |
| 1.4 | Build reusable UI component library (Button, Card, StatusBadge, Modal, Input, DataTable) | Web | `src/components/ui/*` |
| 1.5 | Add missing columns to DB schema + create migration | DB | `packages/db/migrations/` |
| 1.6 | Implement Order Version Check middleware | API | `middleware/version-check.ts` |
| 1.7 | Implement Edit Lock middleware + table | API | `middleware/edit-lock.ts`, `routes/orders/edit-lock.ts` |
| 1.8 | Implement Elevation Token Validator middleware | API | `middleware/elevation-token.ts` |
| 1.9 | Implement Self-Approval Guard middleware | API | `middleware/self-approval.ts` |

### Sprint 2: Web Dashboard — Core Screens (Week 2)

| # | Task | Files |
|---|------|-------|
| 2.1 | Owner Dashboard (`home/page.tsx` for owner): KPI cards, revenue trend, outlet status, pending approvals | `home/page.tsx`, `dashboard/OwnerDashboard.tsx` |
| 2.2 | Outlet Management (`outlets/page.tsx`): CRUD branches, operating hours, tax rules | `outlets/page.tsx`, `components/outlets/*` |
| 2.3 | Staff Management (`users/page.tsx`): add/edit/deactivate staff, role assignment | `users/page.tsx`, `components/users/*` |
| 2.4 | Manager Dashboard: KPI cards, active orders, staff online, inventory alerts | `manager/page.tsx`, `dashboard/ManagerDashboard.tsx` |
| 2.5 | Approval Queue (`approvals/page.tsx`): discounts, refunds, voids, wastage | `approvals/page.tsx` |
| 2.6 | Audit Log Viewer (`audit/page.tsx`): global, searchable, filterable by date/branch/actor/action | `audit/page.tsx`, `components/audit/*` |
| 2.7 | Finance Overview (`finance/page.tsx`): P&L, revenue, expenses summary | `finance/page.tsx` |

### Sprint 3: Web Dashboard — Operations Screens (Week 3)

| # | Task | Files |
|---|------|-------|
| 3.1 | Shift Scheduler (`staff/shifts/page.tsx`): calendar view, shift windows, staff assignment | `staff/shifts/page.tsx` |
| 3.2 | Floor Layout Editor (`floor/layout/page.tsx`): drag-and-drop floor plan, table CRUD | `floor/layout/page.tsx` |
| 3.3 | Table Operations (`floor/tables/page.tsx`): enable/disable, force-close | `floor/tables/page.tsx` |
| 3.4 | Inventory Dashboard (`inventory/page.tsx`): stock levels, GRN entry, low stock alerts | `inventory/page.tsx` |
| 3.5 | Stock Take (`inventory/stock-take/page.tsx`): blind count sessions, variance review | `inventory/stock-take/page.tsx` |
| 3.6 | EOD Runner (`eod/page.tsx`): prerequisite check, Z-report review, sign-off | `eod/page.tsx` |
| 3.7 | Tax Reports (`finance/tax/page.tsx`): FBR/PRA collection per period, export CSV/PDF | `finance/tax/page.tsx` |
| 3.8 | Expense Management (`finance/expenses/page.tsx`): operational expenses by category | `finance/expenses/page.tsx` |

### Sprint 4: Web Dashboard — Advanced + Missing API (Week 4)

| # | Task | Files |
|---|------|-------|
| 4.1 | Recipe/BOM Builder (`menu/recipes/page.tsx`): link menu items to ingredients | `menu/recipes/page.tsx` |
| 4.2 | Deal & Promotion Manager (`marketing/promotions/page.tsx`): time-based, branch-specific | `marketing/promotions/page.tsx` |
| 4.3 | Accountant Dashboard: financial widgets, revenue by period, expense by category | `dashboard/AccountantDashboard.tsx` |
| 4.4 | Auditor Dashboard: read-only global view, priority flags | `dashboard/AuditorDashboard.tsx` |
| 4.5 | Kitchen Monitor (`kitchen-monitor/page.tsx`): KDS queue status across stations | `kitchen-monitor/page.tsx` |
| 4.6 | Rider Performance (`rider-performance/page.tsx`): delivery times, assignments | `rider-performance/page.tsx` |
| 4.7 | Create missing API routes: `/outlets`, `/floors`, `/tables`, `/shifts`, `/kitchen/queue`, `/finance/*` | `apps/api/src/routes/*` |

### Sprint 5: Flutter Mobile — Waiter & Rider (Week 5)

| # | Task | Files |
|---|------|-------|
| 5.1 | Order Creation Sheet: category tabs, item grid, size toggles, modifiers, add-ons, notes | `waiter/waiter_order_creation_sheet.dart` |
| 5.2 | Table Seating Dialog: covers input, customer name | `waiter/waiter_table_seating_dialog.dart` |
| 5.3 | Table Transfer & Merge dialogs | `waiter/waiter_table_transfer_dialog.dart`, `waiter_table_merge_dialog.dart` |
| 5.4 | Item 86 alert integration: Socket.io listener, grey out items, toast | `waiter/*` |
| 5.5 | Rider Delivery Detail: customer info, address, COD amount, status buttons | `rider/rider_delivery_detail_screen.dart` |
| 5.6 | Rider Status Flow: Accepted → Picked Up → On Route → Delivered/Failed | `rider/*` |
| 5.7 | COD Collection Dialog + Failed Delivery Dialog | `rider/rider_cod_dialog.dart`, `rider_failed_dialog.dart` |
| 5.8 | Customer phone dial integration (`url_launcher`) | `rider/*` |

### Sprint 6: Flutter Mobile — Manager, Owner, Kitchen (Week 6)

| # | Task | Files |
|---|------|-------|
| 6.1 | Manager KPI Cards on Dashboard | `manager/manager_dashboard_screen.dart` |
| 6.2 | Manager EOD Trigger Screen | `manager/manager_eod_screen.dart` |
| 6.3 | Manager Item 86 History | `manager/manager_86_history_screen.dart` |
| 6.4 | Manager Low Stock Alerts | `manager/manager_low_stock_screen.dart` |
| 6.5 | Owner Multi-Branch Overview: real data from API | `owner/owner_overview_screen.dart` |
| 6.6 | Owner Financial Summary: branch-wise P&L | `owner/owner_finance_summary_screen.dart` |
| 6.7 | Kitchen Real Ticket Queue: per-station, status buttons, elapsed timer | `kitchen/kitchen_queue_screen.dart` |
| 6.8 | Kitchen Sound Alerts (`audioplayers`) | `kitchen/*` |
| 6.9 | Kitchen 86 button per item | `kitchen/kitchen_queue_screen.dart` |

### Sprint 7: POS Desktop — Layout & Core (Week 7)

| # | Task | Files |
|---|------|-------|
| 7.1 | Implement exact three-column layout (Header, OrderWorkspace, CatalogGrid, Footer) | `src/renderer/App.tsx`, `components/PosHeader.tsx`, `components/OrderWorkspace.tsx`, `components/CatalogGrid.tsx`, `components/PosFooter.tsx` |
| 7.2 | Theme toggle (light/dark) with persistent preference | `src/renderer/App.tsx` |
| 7.3 | Global search (Ctrl+K) filtering catalog items | `components/PosHeader.tsx` |
| 7.4 | Line items table with steppers, notes, summary, discount, tax, total bill | `components/OrderWorkspace.tsx` |
| 7.5 | Catalog grid with quick items, category tabs, product cards, size toggles S/M/L/XL | `components/CatalogGrid.tsx` |
| 7.6 | Table Inquiry Modal | `components/modals/TableInquiryModal.tsx` |
| 7.7 | Order Inquiry Modal with filters | `components/modals/OrderInquiryModal.tsx` |
| 7.8 | Order Details Modal with Print action | `components/modals/OrderDetailsModal.tsx` |

### Sprint 8: POS Desktop — Workflows & Offline (Week 8)

| # | Task | Files |
|---|------|-------|
| 8.1 | Cash Drawer Operations Screen (Pay-In, Pay-Out, Float Drop, No-Sale) with manager elevation | `components/modals/CashDrawerModal.tsx` |
| 8.2 | Blind Cash Close flow | `components/modals/BlindCashCloseModal.tsx` |
| 8.3 | Split Bill interface with tender validation | `components/modals/SplitBillModal.tsx` |
| 8.4 | Hold/Resume orders | `components/modals/HoldOrderModal.tsx` |
| 8.5 | Void, Cancel, Refund workflows with reason taxonomy | `components/VoidModal.tsx` (update), `components/CancelModal.tsx` (update), `components/RefundModal.tsx` (create) |
| 8.6 | Offline mode: SQLite local storage, queue, sync worker, conflict resolution | `src/main/db/local-orders.ts`, `src/main/workers/sync-worker.ts` |
| 8.7 | Receipt print with PKR formatting and duplicate watermark | `src/main/print/receipt-printer.ts` |

### Sprint 9: Security, Testing & Polish (Week 9)

| # | Task |
|---|------|
| 9.1 | Implement remaining middleware: Refund Tender Matching, Cross-Tender Dual Approval, No-Sale Rate Limiter, EOD Prerequisite Validator, Item 86 Event Bus, WAC Snapshot, Blind Count Enforcement |
| 9.2 | Add all missing DB indexes |
| 9.3 | Verify all audit `writeAuditLog` calls match `SENSITIVE_ACTIONS` list |
| 9.4 | Unit tests for all middleware |
| 9.5 | Unit tests for all API route handlers (happy path + error cases) |
| 9.6 | Integration tests: full order lifecycle (create → send to kitchen → mark ready → serve → pay → refund) |
| 9.7 | End-to-end tests for critical flows using Playwright (web) / integration tests (API) |
| 9.8 | Accessibility audit: WCAG AA contrast checks, keyboard navigation, ARIA labels |
| 9.9 | Performance audit: API response times, DB query plans, Flutter app startup time |

---

## 10. Testing & QA Strategy

### 10.1 Test Coverage Targets

| Layer | Target | Tools |
|-------|--------|-------|
| API Unit Tests | 80% coverage | Vitest + `supertest` |
| Middleware Unit Tests | 100% coverage | Vitest (mock req/res/next) |
| DB Schema Tests | Validations, constraints | `drizzle-kit` generate + manual verification |
| Web Dashboard Component Tests | Critical components | Vitest + React Testing Library |
| Web Dashboard E2E | Critical user flows | Playwright |
| Flutter Widget Tests | Screen rendering, interactions | `flutter_test` |
| Flutter Integration Tests | Full app flows | `integration_test` |
| POS Desktop E2E | Order creation, payment, refund | Playwright (Electron) |

### 10.2 Critical Test Scenarios

| # | Scenario | Apps Involved |
|---|----------|---------------|
| 1 | Cashier creates dine-in order → waiter sends to kitchen → kitchen marks ready → waiter serves → cashier takes payment → receipt prints | POS, Mobile, KDS |
| 2 | Cashier applies discount > max% → manager PIN override → discount applied | POS, API |
| 3 | Cashier requests refund → manager approves via mobile app → refund processed with original tender | POS, Mobile, API |
| 4 | Cross-tender refund → two manager elevations required → refund processed | POS, API |
| 5 | Store keeper creates stock count → counts items (blind) → manager reviews variance → adjustment posted | Web, API |
| 6 | Kitchen marks item 86 → POS greys out item → waiter app shows alert → all within 2 seconds | KDS, POS, Mobile, API |
| 7 | Cashier closes shift → blind count → variance flagged → manager reviews | POS, Web, API |
| 8 | EOD trigger → prerequisite check fails (open shift) → EOD blocked → shift closed → EOD succeeds | Web, API |
| 9 | Owner views audit log → sees all actions with actor, timestamp, terminal | Web, API |
| 10 | Offline mode: POS creates order offline → reconnects → syncs → no conflicts | POS, API |

---

## Appendix A: API Endpoint Summary (Complete)

### Authentication
- `POST /auth/login` — Login with email/password
- `POST /auth/refresh` — Refresh access token
- `GET /auth/me` — Get current user

### Dashboard
- `GET /dashboard/kpis?scope=all|outlet&outlet_id={id}` — KPI metrics

### Outlets (Branches)
- `GET /outlets` — List all outlets
- `POST /outlets` — Create outlet
- `GET /outlets/{id}` — Get outlet detail
- `PATCH /outlets/{id}` — Update outlet
- `PATCH /outlets/{id}/hours` — Set operating hours
- `PATCH /outlets/{id}/tax-rules` — Set tax rules
- `GET /outlets/status` — Get all outlet status (Owner mobile)

### Menu
- `GET /menu/items` — List menu items
- `POST /menu/items` — Create menu item
- `GET /menu/items/{id}` — Get item detail
- `PATCH /menu/items/{id}` — Update item
- `POST /menu/items/{id}/outlets` — Assign to outlets
- `POST /menu/items/{id}/86` — Mark out of stock
- `POST /menu/items/{id}/un-86` — Restore stock
- `GET /menu/items/86/history` — 86 event history

### Recipes (BOM)
- `GET /recipes` — List recipes
- `POST /recipes` — Create recipe
- `PATCH /recipes/{id}` — Update recipe

### Orders
- `GET /orders` — List orders (with filters)
- `GET /orders/active` — Active orders
- `GET /orders/{id}` — Get order detail
- `POST /orders` — Create order
- `POST /orders/{id}/void` — Void pre-kitchen order
- `POST /orders/{id}/cancel` — Cancel post-kitchen order
- `POST /orders/{id}/refund` — Refund post-payment
- `POST /orders/{id}/refund/cross-tender` — Cross-tender refund
- `POST /orders/{id}/hold` — Hold order
- `POST /orders/{id}/resume` — Resume held order
- `POST /orders/{id}/reprint` — Reprint receipt
- `POST /orders/{id}/split` — Split bill
- `POST /orders/{id}/edit-lock` — Acquire edit lock
- `DELETE /orders/{id}/edit-lock` — Release edit lock
- `POST /orders/{id}/edit-lock/takeover` — Request takeover

### Tables / Floor
- `GET /floors` — List floors
- `POST /floors` — Create floor
- `PATCH /floors/{id}` — Update floor
- `GET /tables` — List tables
- `PATCH /tables/{id}` — Update table status
- `POST /tables/transfer` — Transfer order between tables
- `POST /tables/merge` — Merge two tables
- `POST /tables/{id}/force-close` — Force-close occupied table
- `POST /tables/{id}/bill-request` — Request bill (notify cashier)

### Inventory
- `GET /inventory` — Stock levels
- `POST /inventory/grn` — Create GRN
- `GET /inventory/grn` — List GRNs
- `POST /inventory/wastage` — Record wastage
- `GET /inventory/low-stock` — Low stock alerts
- `GET /inventory/transfers` — List transfers
- `POST /inventory/transfers` — Create transfer draft
- `POST /inventory/transfers/{id}/dispatch` — Dispatch transfer
- `POST /inventory/transfers/{id}/receive` — Receive transfer
- `POST /inventory/transfers/{id}/dispute` — Dispute transfer
- `POST /stock-counts` — Create blind count session
- `POST /stock-counts/{id}/submit` — Submit counted values
- `POST /stock-counts/{id}/variance-review` — Review variance

### Cash Drawer
- `POST /cash-drawer/pay-in` — Pay-in
- `POST /cash-drawer/pay-out` — Pay-out
- `POST /cash-drawer/float-drop` — Float drop
- `POST /cash-drawer/no-sale` — No-sale drawer open

### EOD
- `GET /eod/status` — EOD status for outlet
- `POST /eod/run` — Trigger EOD
- `POST /eod/{id}/sign-off` — Sign off Z-report
- `POST /eod/{id}/reopen` — Reopen business day (Owner only)

### Finance
- `GET /finance/revenue` — Revenue report
- `GET /finance/expenses` — Expense report
- `POST /finance/expenses` — Record expense
- `GET /finance/tax` — Tax report
- `GET /finance/refunds` — Refund impact report
- `POST /finance/salary` — Record salary disbursement
- `GET /finance/supplier-payments` — Supplier invoices
- `POST /finance/supplier-payments/{id}/pay` — Mark invoice paid

### Staff / Users
- `GET /users` — List staff
- `POST /users` — Create staff
- `PATCH /users/{id}` — Update staff
- `DELETE /users/{id}` — Deactivate staff

### Shifts
- `GET /shifts` — List shifts
- `POST /shifts` — Create shift
- `PATCH /shifts/{id}` — Update shift
- `POST /shifts/{id}/assign` — Assign staff to shift

### Approvals
- `GET /manager/approval-queue` — Get approval queue
- `POST /manager/approval-queue/{id}` — Approve/reject item

### Elevation Tokens
- `POST /elevation-tokens` — Issue token
- `POST /elevation-tokens/{id}/consume` — Consume token
- `GET /elevation-tokens/active` — List active tokens

### Audit
- `GET /audit/events` — Query audit logs
- `GET /audit/summary` — Audit summary

### Kitchen
- `GET /kitchen/queue` — Per-station ticket queue
- `PATCH /kitchen/queue/{ticketId}/items/{itemId}` — Update item status

### Rider
- `GET /rider/deliveries` — Assigned deliveries
- `PATCH /rider/deliveries/{id}` — Update delivery status
- `GET /rider/metrics` — Performance metrics

### Aggregator
- `POST /aggregator/ingest` — Manual order ingestion

### Compliance
- `GET /compliance` — Compliance status
- `POST /compliance/test` — Test harness

---

## Appendix B: Design Token Quick Reference (All Apps)

```
LIGHT THEME:
  primary:        #1A73E8
  primaryFg:      #FFFFFF
  success:        #28A745
  warning:        #FFC107
  danger:         #DC3545
  background:     #F8F9FA
  surface:        #FFFFFF
  surfaceMuted:   #F1F3F5
  border:         #E9ECEF
  textPrimary:    #212529
  textSecondary:  #6C757D
  brandAccent:    #FF6B35

DARK THEME:
  primary:        #3B82F6
  primaryFg:      #FFFFFF
  success:        #22C55E
  warning:        #F59E0B
  danger:         #EF4444
  background:     #121826
  surface:        #1A2234
  surfaceMuted:   #243047
  border:         #2D3B55
  textPrimary:    #F8FAFC
  textSecondary:  #94A3B8
  brandAccent:    #FB923C

STATUS MAPPING:
  Available  → success (green)
  Occupied   → warning (amber)
  Unpaid     → danger (red)
  Reserved   → primary (blue)
  Closed     → mutedStrong (grey)
  Completed  → success
  On the way → primary
  Cancelled  → danger
```

---

*Document Version: 1.0*
*Generated: 2026-05-11*
*Scope: Complete DineOS implementation from current state (~40%) to production-ready (100%)*
