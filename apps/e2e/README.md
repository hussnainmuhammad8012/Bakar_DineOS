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

## Authenticated portal workflow tests

The authenticated suite is enabled when the relevant local test-account environment variables are present. It never stores credentials in the repository or in the test source.

PowerShell example (enter your own test-account values locally; do not paste them into chat or commit them):

```powershell
$env:E2E_BUSINESS_EMAIL = "your-business-test-account-email"
$env:E2E_BUSINESS_PASSWORD = "your-business-test-account-password"
$env:E2E_SUPERADMIN_EMAIL = "your-superadmin-test-account-email"
$env:E2E_SUPERADMIN_PASSWORD = "your-superadmin-test-account-password"
pnpm test:e2e
```

The suite:
- Logs into the Business Portal and visits the main business modules.
- Creates uniquely named synthetic brand, menu category, menu item, raw-material and recipe records.
- Logs into Super Admin and visits the platform administration modules.
- Fails when a visited portal returns HTTP 5xx responses.

These workflow tests create records in the configured test database and intentionally do not delete them. Names include an `e2e-` timestamp suffix so the generated records can be identified and reviewed. The current Super Admin test does not verify MFA; the known MFA bypass remains a security release blocker.

The authenticated tests are skipped when their matching environment variables are absent. The original four smoke tests remain runnable without test-account credentials.
