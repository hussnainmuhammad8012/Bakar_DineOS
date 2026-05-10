# DineOS Design Guide — POS & Cross-App Theming

This document is the **source of truth** for visual design when implementing features (including phases in `TRANSFORMATION_PLAN.md`). It preserves the **Golden Oven POS** reference layout: light and dark themes, modals, and status semantics. **Each deployable app keeps its own theme/token files** in its codebase; this guide defines **what values and rules** those local files must mirror so production apps can be hosted separately without a shared compile step.

---

## 1. Scope

| Surface | Layout fidelity | Theming |
|--------|------------------|---------|
| **POS (Electron)** | **Exact** — structure, density, modals, and chrome match this guide. | Light + dark; tokens live only under `apps/pos-desktop` (or equivalent). |
| **Web dashboards** (tenant, superadmin) | **Relaxed** — same colors, type scale, radii, and components; page layout follows dashboard patterns, not the POS grid. | Same semantic palette; tokens live only under each Next.js app. |
| **Mobile (Flutter)** | **Relaxed** — same semantic colors and typography rhythm; touch targets and navigation follow mobile patterns. | Light + dark; tokens live only in the Flutter app. |

**Rule:** No monorepo-wide “one file builds all themes” requirement. **Duplicate** the canonical values from **Section 3** into each app’s local theme module. When a value changes, update this guide first, then each app’s local tokens.

---

## 2. Design principles

- **Readable hierarchy:** One primary action (blue), totals and success in green, danger/disruption in red, pending/occupied in amber, informational/reserved in blue accent.
- **Soft chrome:** Rounded corners (8–12px), light shadows in light mode; subtle borders in dark mode.
- **Operational clarity:** Table and order status must be scannable (color + label, never color alone).
- **Two themes:** Light (default for daytime/back-office preference) and dark (POS low-light). User toggle in POS header; other apps should offer the same preference where practical.

---

## 3. Canonical color system

Use **semantic names** in code (`primary`, `success`, `warning`, `danger`, `surface`, etc.). Hex below are the **authoritative production targets** (adjust slightly for contrast on a given platform if accessibility audit requires it; document deviations in the app’s README only).

### 3.1 Light theme

| Token | Hex | Usage |
|-------|-----|--------|
| `primary` | `#1A73E8` | Primary buttons, active tab, selected size (S/M/L/XL), links, reserved/“on the way” accents. |
| `primaryForeground` | `#FFFFFF` | Text/icons on primary buttons. |
| `success` | `#28A745` | Available, completed, online indicator, **total bill** emphasis. |
| `warning` | `#FFC107` | Occupied, pending attention (not yet failure). |
| `danger` | `#DC3545` | Unpaid, cancelled, destructive actions (delete), critical alerts. |
| `reserved` | `#1A73E8` | Reserved tables (same family as primary; can alias). |
| `closed` / `mutedStrong` | `#6C757D` | Closed tables, disabled-strong borders (grey legend). |
| `background` | `#F8F9FA` | App canvas. |
| `surface` | `#FFFFFF` | Cards, modals, sidebar panels. |
| `surfaceMuted` | `#F1F3F5` | Inset rows, table header band. |
| `border` | `#E9ECEF` | Dividers, inputs. |
| `textPrimary` | `#212529` | Main labels. |
| `textSecondary` | `#6C757D` | Hints, column headers, timestamps. |
| `brandAccent` | `#FF6B35` | Logo flame / brand mark (orange); use sparingly. |

### 3.2 Dark theme

| Token | Hex | Usage |
|-------|-----|--------|
| `primary` | `#3B82F6` | Primary actions, active states (electric blue). |
| `primaryForeground` | `#FFFFFF` | On primary. |
| `success` | `#22C55E` | Align with light semantics (available, completed, total). |
| `warning` | `#F59E0B` | Occupied / pending. |
| `danger` | `#EF4444` | Unpaid, cancelled, delete. |
| `background` | `#121826` | Main canvas (deep navy/charcoal). |
| `surface` | `#1A2234` | Raised panels, modals. |
| `surfaceMuted` | `#243047` | Nested blocks, table headers. |
| `border` | `#2D3B55` | Separators, inputs. |
| `textPrimary` | `#F8FAFC` | Primary text. |
| `textSecondary` | `#94A3B8` | Secondary text. |
| `brandAccent` | `#FB923C` | Logo flame; slightly warmer for dark bg. |

### 3.3 Status mapping (all apps)

| Concept | Light | Dark | Notes |
|---------|-------|------|--------|
| Available | `success` | `success` | Green. |
| Occupied | `warning` | `warning` | Amber/orange. |
| Unpaid | `danger` | `danger` | Red. |
| Reserved | `primary` | `primary` | Blue. |
| Closed | `mutedStrong` | `textSecondary` | Grey. |
| Completed (order) | `success` | `success` | Badge. |
| On the way | `primary` | `primary` | Badge. |
| Cancelled | `danger` | `danger` | Badge. |

---

## 4. Typography

- **Family:** System UI stack acceptable; preferred **Inter** or **Roboto** where bundled (POS/web). Flutter: use **`.SF Pro` / Roboto** per platform or embed Inter if product standard is set later.
- **Scale (reference):**
  - App title / logo text: 16–18px, semibold.
  - Section titles: 14–15px, semibold.
  - Body: 13–14px, regular.
  - Table numerics: tabular figures where available (POS totals, qty).
  - **Total bill:** largest weight on the order panel — e.g. 24–28px semibold, `success` color.

---

## 5. Layout, spacing, shape

- **Corner radius:** 8px (inputs, small buttons), 10–12px (cards, modals).
- **Shadow (light):** Soft card shadow (low elevation); modals slightly stronger + scrim.
- **Shadow (dark):** Prefer **border** + slight lift; avoid heavy black shadows.
- **Spacing scale:** 4 / 8 / 12 / 16 / 24 / 32 px.
- **Touch (mobile):** Minimum tap target 44×44 logical px; POS desktop uses pointer-optimized controls.

---

## 6. POS screen — exact structure (Electron)

This section is **normative** for `apps/pos-desktop`. Other apps do not copy the three-column grid but **do** reuse tokens and components where applicable.

### 6.1 Header (top bar)

- **Left:** Brand mark (flame) + product name (“Golden Oven POS” in mockups; replace with product name in production if rebranding).
- **Center:** Global search — placeholder: `Search item by name or code...`; shortcut hint **Ctrl+K**.
- **Right:** `Table View`, `Order Inquiry`, **theme toggle** (moon/sun).

### 6.2 Left column — order workspace

- **Tabs:** `Order List` | `Customer` (underline or pill for active).
- **Order type:** Segmented control — `Dine In` | `Takeaway` | `Delivery` (active = primary).
- **Table selector:** Dropdown, e.g. `Table 08, 4 Seats` (seat count as badge where designed).
- **Line items table:** Columns **Item**, **Qty** (stepper − / +), **Price**, **Total**; row actions: remove (trash, `danger`).
- **Notes:** `Add Note` affordance.
- **Summary:** Subtotal; **Discount** (percent input); tax line (**GST** or locale label, e.g. 5–6% per region).
- **Total bill:** Prominent `success` color.
- **Primary CTA:** Full-width **PLACE ORDER** with cart icon (`primary`).
- **Table status summary:** Four compact stat cards: **Available** (green), **Occupied** (amber), **Unpaid** (red), **Reserved** (blue).

### 6.3 Center / right — catalog

- **Quick items:** Horizontal scroll chips/cards (e.g. water, cola) with price.
- **Categories:** Horizontal tabs (e.g. PIZZA, BURGER, …) + **Filter** action.
- **Product grid:** Card per item — name, size toggles **S M L XL** (default **S** selected = `primary`), price.

### 6.4 Footer (status bar)

- Date (e.g. `09-Apr-2026 Thursday`), time, **Shift** label, **Cashier**, **Total Bills** count, **Online** with green dot (or offline state).

---

## 7. POS modals — exact behaviors

All modals: scrim overlay, rounded surface, close affordance, keyboard focus trap where applicable.

### 7.1 Table inquiry

- Title: **Table Inquiry**.
- Search: filter by table number.
- **Legend:** Available | Occupied | Reserved | Closed (color dots matching Section 3.3).
- **Sections:** By floor — e.g. **Ground Floor**, **First Floor**.
- **Grid:** Table cards — number, seat count, status color on border or badge.
- **Footer:** **Close** (centered or full-width secondary).

### 7.2 Order inquiry

- Title: **Order Inquiry**.
- **Filters row:** Date range, order type, search (and entry to advanced filters).
- **Table columns:** Order No., Type, Table, Customer, Amount, Status, Time.
- **Status badges:** Completed (green), On the way (blue), Cancelled (red).
- **Footer:** **Close**.

### 7.3 Order inquiry — filters (advanced)

- Title: **Order Inquiry Filters**.
- **Fields:** From date, To date, Order type, Status, Table, Customer search, Min amount, Max amount.
- **Actions:** **Reset** (outline/secondary), **Apply Filters** (`primary`).

### 7.4 Order details

- Title: **Order Details**.
- **Header actions:** **Print** (`primary` or outline primary), **X** close.
- **Body:** Two columns — **Order info** (metadata list), **Order items** (line table + subtotal, discount, tax, **total** in `success`).
- **Footer:** **Close**.

---

## 8. Web dashboards & superadmin

- Use the **same semantic tokens** (Section 3) in local theme files.
- **Layout:** Standard dashboard sidebar/top nav; do not force POS three-column layout.
- **Components:** Buttons, badges, inputs, modals should **feel related** to POS (radii, primary blue, status colors).
- **Data tables:** Reuse status badge rules from order inquiry.

---

## 9. Mobile (Flutter)

- **Themes:** `ThemeData` light/dark with `ColorScheme` mapped from Section 3.
- **Density:** Mobile spacing; bottom sheets may replace some POS modals.
- **Parity:** Status colors and typography **rhythm** match; pixel-perfect POS layout is **not** required on phone form factors.

---

## 10. Per-app token ownership (no shared compiler)

For each repository/app that ships separately:

1. Add a **local** file (e.g. `theme/tokens.dart`, `styles/tokens.ts`, `app/globals.css` variables) that **duplicates** the hex values from Section 3.
2. **Comment** in that file: `See DESIGN_GUIDE.md — do not drift without updating the guide.`
3. When design changes: edit **this guide** → then update **each** app’s local file in the same PR or a tracked follow-up.

Optional: a **human-maintained** table in each app’s README listing token file path is enough for onboarding.

---

## 11. Accessibility & internationalization

- Ensure text contrast meets **WCAG AA** for `textPrimary` / `textSecondary` on `surface` and `background`.
- Do not rely on color alone for status; include **text** in badges and table labels.
- Tax labels (**GST**), currency symbol, and date formats are **locale-driven**; the guide’s percentages in mockups are placeholders.

---

## 12. Reference assets

- POS mockups (light/dark) are stored under the project assets path used in design reviews (e.g. workspace `assets/`). Link or copy for Figma/handoff as needed.

---

## 13. Relation to `TRANSFORMATION_PLAN.md`

- **TRANSFORMATION_PLAN** defines **backend, data, and compliance** work by phase.
- **This guide** defines **visual and UX consistency** for POS and sibling apps.
- Phase work should **not** introduce new ad-hoc colors; extend semantic tokens if a new state is required (document here first).

---

## Document control

| Version | Date | Notes |
|---------|------|--------|
| 1.0 | 2026-05-10 | Initial guide from Golden Oven POS reference; per-app tokens, no shared compile. |
