# DineOS web release acceptance checklist

This checklist is the manual acceptance gate for the browser-only portfolio release. It is intentionally separate from unit tests: a green unit-test run does not prove the complete application works against PostgreSQL, Redis, cookies and a real browser.

## Environment

- Node.js 20+
- pnpm 9.4.x
- PostgreSQL with all migrations applied
- Redis reachable by the API and worker
- A tenant with at least two outlets, users with different role assignments, menu items, inventory movements and sample orders
- Distinct dashboard and POS JWT secrets; a cookie signing secret of at least 32 characters
- `API_INTERNAL_URL` pointing to the API from the Next.js server process

Start the web release services with:

```bash
pnpm install --frozen-lockfile
pnpm db:up
pnpm db:migrate
pnpm dev:web
```

## Authentication and authorization

- [ ] Login creates HttpOnly access and refresh cookies; neither token is readable from browser JavaScript.
- [ ] A protected page without an access cookie redirects to login.
- [ ] An invalid or expired access token cannot render a protected page.
- [ ] A refresh token is rejected when presented as a dashboard API bearer token or socket credential.
- [ ] An expired/missing access cookie is refreshed server-side when a protected page is requested, without exposing tokens to browser JavaScript.
- [ ] Refresh rotates the refresh token; replaying the old refresh token is rejected.
- [ ] Logout verifies token signatures before revoking access and refresh JTIs, then clears both browser cookies.
- [ ] If Redis is unavailable during logout, the server reports that revocation could not be confirmed instead of claiming success.
- [ ] A user with no outlet assignments receives an empty outlet scope, never tenant-wide access.
- [ ] An outlet-scoped user cannot read another outlet's orders, inventory or receipt data by changing an ID.
- [ ] A read-only role receives 403 for write operations in the core dashboard API policy.
- [ ] Store keepers can read assigned outlet status and perform permitted inventory operations, but cannot use finance or menu administration.
- [ ] Accountant and auditor access matches the role matrix; auditor write restrictions remain active.

## Dashboard workflows

### Menu

- [ ] Load categories and menu items for the current tenant/outlet scope.
- [ ] Create and edit a category.
- [ ] Create and edit a menu item with a valid category and price.
- [ ] Confirm an unauthorized role cannot write menu data.
- [ ] Confirm the dashboard shows loading, empty and API-error states.

### Orders and receipts

- [ ] Load the recent order list and filter by status.
- [ ] Open order details and confirm the table name, items, quantities, modifiers and totals.
- [ ] Request a duplicate receipt and confirm a reprint audit entry is written.
- [ ] Print the receipt and confirm it carries a visible **DUPLICATE RECEIPT** watermark.
- [ ] Confirm an outlet-scoped user cannot reprint an order from another outlet.
- [ ] Confirm void/cancel remains unavailable in the dashboard until the manager elevation/approval UI is implemented.

### Inventory

- [ ] Load stock items and movement history for the assigned outlets.
- [ ] Receive stock and confirm quantity and weighted-average cost update correctly.
- [ ] Record a permitted stock adjustment and confirm its audit trail.
- [ ] Confirm a user without inventory write permission receives 403.

### Reports and finance

- [ ] Load the report catalogue and execute a report with a valid date range.
- [ ] Reject an invalid date range where the start date is after the end date.
- [ ] Export the displayed result to CSV and confirm commas, quotes, Unicode and spreadsheet-formula-like strings are safely escaped.
- [ ] Load expenses and tax pages with an accountant account.
- [ ] Confirm roles without finance access cannot call the corresponding API endpoints.

### Users and outlets

- [ ] Load permitted users and outlet status.
- [ ] Verify user block/reset-PIN actions follow the intended role policy and audit requirements.
- [ ] Confirm store keepers can view their assigned outlet status but cannot create or edit outlets.

## Release checks

- [ ] `pnpm typecheck:web` passes.
- [ ] `pnpm lint:web` passes.
- [ ] `pnpm test:web` passes.
- [ ] `pnpm build:web` passes with production environment variables.
- [ ] Run the manual acceptance checks above against a clean database and Redis instance.
- [ ] Review historical Git commits for previously tracked secrets; rotate any exposed credentials and scrub history before making the repository public.
- [ ] Verify the deployed dashboard and API use HTTPS, secure cookies, correct CORS origins and non-placeholder secrets.

## Known release boundaries

- API lint currently keeps legacy explicit-any, console and unused-variable findings non-blocking; the tenant-source security rule remains enforced while the backlog is retired.
- POS-device and superadmin authentication contexts are separate from the dashboard route-permission matrix and require independent security acceptance.
- Dashboard realtime sockets are disabled until a cookie-authenticated handshake can be implemented without exposing bearer tokens to browser JavaScript.
- Order void/cancel approval is not exposed in the dashboard yet.
- Finance landing page is navigation; it is not a consolidated accounting statement.
- Native Android, iOS and desktop clients are not part of this release pipeline.
