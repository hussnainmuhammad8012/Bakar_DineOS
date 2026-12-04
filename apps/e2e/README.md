# DineOS browser acceptance tests

These Playwright tests use the existing local development stack. They do not
start or stop services, run migrations, seed the database, or create test
identities.

## Prerequisites

- Node.js 20+
- pnpm 9+
- Docker development dependencies running
- DineOS APIs and portals running with `pnpm run dev:web`
- Chromium installed for the Playwright version in the lockfile

Expected local services:

| Service | URL |
| --- | --- |
| Business Portal | http://localhost:3000 |
| Super Admin Portal | http://localhost:3001 |
| Business API | http://localhost:4000 |
| Super Admin API | http://localhost:4001 |

First-time browser setup, from the repository root:

```cmd
pnpm --filter e2e exec playwright install chromium
```

Start the local stack in one CMD window:

```cmd
pnpm run db:up
pnpm run dev:web
```

Run the tests in another CMD window:

```cmd
pnpm test:e2e
```

## Test coverage

The four tests that run without credentials cover:

1. Business API health, including database and Redis status.
2. Business Portal login page rendering.
3. Client-side validation for malformed login input.
4. Super Admin login page rendering and the absence of prefilled privileged credentials.

Three additional authenticated tests run only when their matching environment
variables are present:

- Business Portal core-module navigation.
- A synthetic Business workflow that creates a brand, menu category, menu item,
  raw material, branch stock assignment, stock receipt and linked recipe.
- Super Admin authentication and platform-module navigation.

The authenticated Business workflow **writes records to the configured
database**. It does not delete those records afterward. Generated names include
an `e2e-` timestamp suffix so they can be identified. Run it only against your
dedicated local test database, never a live or shared business database. Existing
records are not intentionally edited or deleted.

## Enable authenticated tests in Windows CMD

Set these variables in the same CMD window where you will run Playwright.
Use dedicated local test-account credentials. Do not put credentials in source
files, commit them, or paste them into chat.

```cmd
set "E2E_BUSINESS_EMAIL=your-business-test-email"
set "E2E_BUSINESS_PASSWORD=your-business-test-password"
set "E2E_SUPERADMIN_EMAIL=your-superadmin-test-email"
set "E2E_SUPERADMIN_PASSWORD=your-superadmin-test-password"
pnpm test:e2e
```

The variables apply only to that CMD window. If they are not set, the three
authenticated tests are reported as skipped, not passed.

Optional URL overrides:

```cmd
set "E2E_BUSINESS_URL=http://127.0.0.1:3000"
set "E2E_SUPERADMIN_URL=http://127.0.0.1:3001"
set "E2E_API_URL=http://127.0.0.1:4000"
pnpm test:e2e
```

## Reports and failure evidence

- HTML report: `apps/e2e/playwright-report/index.html`
- Screenshots, videos and traces on failures: `apps/e2e/test-results/`

Open the HTML report:

```cmd
pnpm test:e2e:report
```

## Known limitation

The current Super Admin authentication implementation has a known MFA/TOTP
verification gap: the login token is marked as TOTP-verified without a real
second-factor challenge. The Super Admin E2E test checks the existing local
workflow and module navigation only. It does not prove that MFA is correctly
implemented. This is acceptable as a documented development limitation for
local testing, but must be fixed before production use.
