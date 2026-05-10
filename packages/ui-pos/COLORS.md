# POS Design System — Color Semantics

> Audit reference: `docs/REBUILD_PLAN.md` POS-001.
>
> Every color in `packages/ui-pos/src/tokens.css` carries a **semantic intent**. Pick a token by what the element MEANS, not by what looks good. The whole point: a Pakistani cashier with limited literacy can learn the visual grammar in minutes and never be confused by it.

## The first rule

**Red is reserved for ERROR. It is NOT used for occupied tables.** The previous CSS used `--color-danger` for both "void" buttons and "occupied" tables, which is exactly the kind of overload that makes a POS feel "shit" to a real cashier. Tables have their own state palette (`--c-table-*`) deliberately distinct from status colors (`--c-status-*`).

## Action colors

| Token | When to use | When NOT to use |
|---|---|---|
| `--c-action-primary` (Royal Pakistan Green) | SAVE, PAY, CONFIRM, the affirmative button on a dialog | Never for navigation, filters, or money displays |
| `--c-action-money` (Currency Gold) | Total amounts, denomination buttons, cash drawer events | Never as a CTA color |
| `--c-action-neutral` (Slate) | HOLD, REMARKS, DISCOUNT (sub-actions, not affirmations) | Never for primary CTA |
| `--c-action-destructive` (Brick Red) | VOID, DELETE, REMOVE | Never for warnings or pending states |

## Status colors (state, not action)

| Token | Means | Examples |
|---|---|---|
| `--c-status-open` (Live Green) | All good, ready, online | sync online, kitchen ready, on-time SLA |
| `--c-status-busy` (Warning Amber) | Pending, in progress, getting close | offline-mode banner, sync queue depth > 0, near-SLA |
| `--c-status-error` (Alert Red) | Something failed | sync failure, FBR rejection, payment declined |
| `--c-status-print` (Sky Blue) | Informational, no action needed | bill printed, awaiting payment |

## Table state colors (purposely distinct palette)

| Token | State |
|---|---|
| `--c-table-free` (deep green) | Available |
| `--c-table-occupied` (deep maroon) | Has an open order. Note: NOT the alert red. |
| `--c-table-reserved` (burnt amber) | Held for a guest |
| `--c-table-bill-printed` (indigo) | Awaiting cashier |
| `--c-table-out-of-service` (grey) | Not available |

## Surface colors

Dark mode is the default for POS terminals (lower glare in restaurant lighting). Light mode is available via `[data-theme="light"]` for printer previews where dark backgrounds waste paper.

## Typography

- Body text: Inter Variable. Tabular-nums on every numeric class.
- Receipts: pre-rasterized Noto Nastaliq Urdu PNG strips because most Pakistani thermal printers can't render Urdu fonts directly.
- Base size 15px (was 14 in old CSS). Kiosks need larger.
- Grand totals: `--fs-3xl` (40px), black weight, money-gold color.

## Touch sizing

- Minimum 60px hit target (`--touch-target`). Anything smaller fails the "during a busy lunch rush" test.
- Primary actions 72px (`--touch-primary`). Cashier finds PAY without looking.
- PIN keypad and denomination buttons 80px (`--touch-keypad`). Single-glance accuracy.

## Urdu RTL

`[dir="rtl"]` flips layouts. Numbers, prices, and totals stay LTR (Western-Arabic digits) because Pakistani receipts and invoices always show numbers in LTR order even in Urdu copy.

## Color contrast

- AA on every interactive element (verified against the dark surface).
- AAA on price + total displays — the cashier reads these dozens of times per shift; they must be effortless.

## Accessibility & motion

`prefers-reduced-motion` collapses every transition to 0ms.

## Adding a new token

1. Decide if it's an action, status, surface, or text token.
2. If you can't slot it cleanly, your design is probably wrong, not the system.
3. Document the intent in this file before adding it to `tokens.css`.

Never add a raw hex color in a component file. If `rg --type css '#[0-9a-fA-F]{3,8}'` returns hits outside `tokens.css`, that is an audit failure.
