# DineOS browser acceptance tests

These tests use the existing local development stack. They do not start or stop
services, create test users, seed data, migrate the database, or mutate business
records.

## Prerequisites

- Node.js 20+
- pnpm 9+
- DineOS development services running with `pnpm dev:web`
- Chromium installed for the Playwright version in the lockfile

## First-time browser setup

From the repository root:

```powershell
pnpm --filter e2e exec playwright install chromium
```

## Run the smoke and security-entry checks

Keep the application services running, then from the repository root:

```powershell
pnpm test:e2e
```

Optional URL overrides:

```powershell
$env:E2E_BUSINESS_URL = "http://127.0.0.1:3000"
$env:E2E_SUPERADMIN_URL = "http://127.0.0.1:3001"
$env:E2E_API_URL = "http://127.0.0.1:4000"
pnpm test:e2e
```

## Reports and evidence

- HTML report: `apps/e2e/playwright-report/index.html`
- Screenshots, videos and traces on failures: `apps/e2e/test-results/`

Open the HTML report:

```powershell
pnpm test:e2e:report
```

## Safety boundary

The initial suite is intentionally read-only. It checks portal entry pages,
client-side login validation and the main API health endpoint. It does not
attempt a real login, create or alter records, issue payments, change inventory,
or touch the database.

Business-workflow tests must remain blocked until a dedicated isolated test
database and synthetic test identities are provisioned. Never point destructive
acceptance tests at the existing development/business database.
