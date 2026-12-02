# DineOS

**A web-based restaurant operations platform for multi-branch food businesses.**

DineOS brings restaurant operations into one browser-based workspace: branch visibility, menu management, order monitoring, inventory control, reporting, and the services that support those workflows.

> **Portfolio release scope:** the supported target here is the tenant-facing web dashboard, Fastify API and background worker. The repository also contains a separate platform-admin web console plus earlier desktop/mobile clients; those applications remain outside this release's CI and deployment target and need their own acceptance pass.

## Product overview

DineOS is designed around the operational model of a restaurant business:

- A tenant can operate one or more outlets.
- Staff access is role-aware and scoped to their permitted tenant/outlets.
- Menu items and categories are centrally managed.
- Inventory quantities and weighted-average cost are tracked at outlet level.
- Orders are recorded and monitored through the tenant API.
- Reports provide operational and financial views over business data.
- Background workers process asynchronous jobs such as queued operations and notifications.

### Web application

The Next.js dashboard currently includes these principal areas:

| Area | Web capability |
| --- | --- |
| Dashboard | Role-specific owner, manager, accountant, brand and auditor views |
| Outlets | Outlet connectivity and active-order monitoring |
| Menu | Category and menu-item creation, editing and activation |
| Orders | Recent order list, status filters, order detail view and audited duplicate-receipt reprint |
| Inventory | Inventory catalogue, outlet stock, receiving and adjustments |
| Reports | Report catalogue, date filters, report execution and CSV export |
| Finance | Navigation into finance submodules |

The interface is built for operational use, with dense data tables, status indicators, branch context, and role-specific navigation.

## Architecture

```mermaid
flowchart LR
  U[Restaurant owner / manager] --> W[Next.js web dashboard]
  W -->|same-origin API proxy| A[Fastify tenant API]
  A --> P[(PostgreSQL)]
  A --> R[(Redis)]
  A --> Q[BullMQ queues]
  Q --> WK[Background worker]
  WK --> P
  WK --> R
```

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Web | Next.js 14, React 18, TypeScript | Dashboard, server routes, browser experience |
| API | Fastify 4, TypeScript | Authentication, tenant APIs and business workflows |
| Data | PostgreSQL 16, Drizzle ORM | Relational data, migrations and tenant isolation |
| Queue/cache | Redis 7, BullMQ | Rate limiting, queues and asynchronous work |
| Validation | Zod | Request and domain input validation |
| Monorepo | pnpm workspaces, Turborepo | Shared packages and application tooling |

### Key engineering decisions

- **Tenant isolation:** tenant-aware database access uses PostgreSQL row-level security and the shared database client. Users with no outlet assignments receive an empty scope rather than tenant-wide access.
- **Context-specific authentication:** dashboard, POS and super-admin tokens use distinct JWT contexts. The web middleware verifies dashboard-context tokens before protected pages are served.
- **Server-held credentials:** browser login and refresh endpoints set HttpOnly cookies. Access tokens are not passed into dashboard client components.
- **Same-origin API access:** dashboard API calls use a Next.js rewrite to the Fastify API, reducing browser CORS and origin configuration.
- **Domain packages:** validation, authentication, tax, recipes, reporting and shared types are kept outside the UI where possible.

## Repository layout

```text
apps/
  api/                 Fastify tenant API
  worker/              BullMQ background worker
  web-dashboard/       Next.js restaurant dashboard
  superadmin-api/      Separate platform administration API (not in this release target)
  superadmin-web/      Separate platform administration UI (not in this release target)
  pos-desktop/         Legacy desktop client, outside web release scope
  kds-desktop/         Legacy desktop client, outside web release scope
  mobile/              Legacy mobile client, outside web release scope
packages/
  auth/                JWT, password and authorization utilities
  db/                  Drizzle schema, migrations and tenant database client
  validators/          Zod API contracts
  recipe-engine/       Recipe and stock deduction domain logic
  tax-engine/          Tax and order calculation logic
  reports-engine/      Report catalogue and query builders
  sync-protocol/       Device sync primitives retained in the monorepo
  ...                  Shared domain and infrastructure packages
docs/
  adrs/                Architecture decision records
  runbooks/            Operational documentation
  api/                 API documentation
```

## Run locally

### Requirements

- Node.js 20 LTS
- pnpm 9.4.0 (Corepack recommended)
- PostgreSQL 16
- Redis 7

### 1. Install

```bash
corepack enable
corepack prepare pnpm@9.4.0 --activate
pnpm install
```

### 2. Configure environment

Copy `.env.example` to `.env` and configure the values for your local services.

At minimum, the web release needs:

- `DATABASE_URL` and `DATABASE_DIRECT_URL`
- `REDIS_URL`
- `COOKIE_SIGNING_SECRET` (at least 32 characters)
- `JWT_SECRET_DASHBOARD`, `JWT_SECRET_POS`, and `JWT_SECRET_SUPERADMIN` for local HS256 development
- `API_INTERNAL_URL` for the Next.js server-to-server API connection
- Dashboard realtime is currently disabled; no browser websocket token is exposed

For production, use independently generated secrets or the supported context-specific RS256 key pairs. Never reuse the example values or commit a real `.env` file.

### 3. Start infrastructure and migrate

```bash
docker compose -f docker-compose.dev.yml up -d postgres redis
pnpm db:migrate
```

### 4. Start the web release

```bash
pnpm dev:web
```

This starts the tenant API, worker and web dashboard. The dashboard runs on port 3000 and the API defaults to port 4000.

### 5. Quality commands

```bash
pnpm typecheck:web
pnpm lint:web
pnpm test:web
pnpm build:web
```

These commands target the web release rather than attempting to build the legacy desktop/mobile clients. The manual browser and database acceptance checklist is in `docs/portfolio/web-release-acceptance.md`.

## Deployment notes

Deploy the web dashboard, tenant API and worker as separate services. PostgreSQL and Redis must be reachable by the API/worker. Configure the same API origin for the Next.js rewrite and the login/refresh/logout server routes.

Required deployment configuration includes:

- A production API origin via `API_INTERNAL_URL` (or `API_URL`)
- A production dashboard JWT verification key/secret matching the API issuer
- A cookie signing secret of at least 32 characters
- Database and Redis connection strings
- HTTPS at the public edge so secure HttpOnly cookies can be used
- A websocket origin if realtime updates are enabled

The `/ready` API endpoint is a process liveness check. The `/health` endpoint checks PostgreSQL and Redis readiness.

## Current release boundaries

This is an actively developed portfolio project, not a claim of a fully audited commercial deployment. The web release has a broad domain foundation, but some product workflows still need end-to-end verification and UI completion.

Known boundaries to keep visible during review:

- Order detail and audited duplicate-receipt reprint are available in the dashboard. The void/cancel approval workflow remains outside the current dashboard UI.
- Finance submodules have separate routes; the finance landing page is navigation, not a consolidated accounting statement.
- Dashboard-context API requests are default-denied unless their route group has an explicit role policy. POS-device and separate superadmin authentication contexts remain outside this web-release authorization matrix and need their own review.
- Dashboard realtime updates are intentionally disabled until the Socket.io handshake can authenticate the HttpOnly dashboard cookie without exposing a bearer token to browser JavaScript. The API socket gateway verifies signed JWTs, checks token revocation and limits outlet room membership to the verified token scope.
- Database migrations and the complete application stack must be exercised against a clean local environment before a production deployment.
- Integrations such as FBR/PRA, payment providers and delivery partners require real credentials, certification and sandbox/production validation.

The CI workflow checks the supported API, worker, shared packages and tenant dashboard. A green CI run is a prerequisite for release, not a substitute for production acceptance testing.

## Security and data handling

- Never commit `.env`, private keys, database backups, real customer data, receipts, logs containing personal information, or production exports.
- Use tenant-scoped database access for all tenant business data.
- Keep dashboard tokens in HttpOnly cookies and validate them on the server.
- Keep production secrets in a secrets manager and rotate any credential that may have been exposed.
- Review the repository for historical data artifacts before changing its visibility.

## Ownership

DineOS is an independently owned project by **Hussnain Muhammad**.

**Proprietary.** All rights reserved. No license to copy, distribute, sublicense or commercially use this software is granted by making the repository visible.

---

*Built as a practical restaurant operations platform, with a focus on multi-tenant architecture, reliable business workflows and maintainable full-stack engineering.*
