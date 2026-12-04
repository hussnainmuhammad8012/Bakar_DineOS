# DineOS

**A multi-tenant restaurant operations platform for managing brands, branches, menus, inventory and day-to-day restaurant workflows.**

DineOS is a TypeScript monorepo containing separate Business and Super Admin web portals, backend services, shared domain packages and client applications. The current portfolio release focuses on the browser-based restaurant operations experience and its supporting APIs.

## Product

### Business Portal
The Business Portal provides restaurant teams with a shared workspace for operational management:

- Tenant, brand and branch context
- Role-aware dashboard and outlet navigation
- Menu categories, items and variants
- Raw-material catalogue and inventory operations
- Stock receiving and adjustments
- Recipes and bill-of-materials (BOM) definitions
- Order monitoring, order details and receipts
- Reports, exports, finance and audit areas

### Super Admin Portal
The platform administration portal contains areas for:

- Client and business administration
- Subscription plans and licenses
- Platform dashboard and operational visibility
- Fleet and device operations
- Invoices and support tickets
- Platform audit activity
- Version and platform administration

The availability of individual actions depends on implementation state, account permissions and tenant configuration. A visible screen should not be interpreted as proof that its complete business workflow has passed acceptance testing.

## Architecture

| Layer | Technology |
|---|---|
| Web applications | Next.js 14, React 18, TypeScript |
| Business API | Fastify 4, TypeScript |
| Super Admin API | Fastify 4, TypeScript |
| Database | PostgreSQL 16, Drizzle ORM |
| Cache and background jobs | Redis 7, BullMQ |
| Validation | Zod |
| Monorepo | pnpm workspaces, Turborepo |
| Testing | Vitest, Playwright |

### Repository structure

```text
apps/
  api/                 Business API
  worker/              Background job worker
  web-dashboard/       Business Portal
  superadmin-api/      Platform administration API
  superadmin-web/      Super Admin Portal
  e2e/                 Playwright browser tests
  pos-desktop/         Desktop POS client
  kds-desktop/         Kitchen display client
  mobile/              Mobile client

packages/
  auth/                Authentication and token utilities
  db/                  Database schema, migrations and tenant access
  recipe-engine/       Recipe and ingredient domain logic
  tax-engine/          Tax and order calculation logic
  reports-engine/      Reporting definitions and query building
  validators/          Shared request validation contracts

docs/
  portfolio/           Portfolio and release documentation
  testing/              Acceptance test register
```

## How the system fits together

A client business operates within its tenant context and manages one or more restaurant branches. Authorized staff maintain menu and ingredient information, manage branch-level inventory, define recipes, record orders and review operational data. The platform separates restaurant operations from platform-level administration.

## Run locally

### Prerequisites

- Node.js 20+
- pnpm 9.4.0
- Docker Desktop
- PostgreSQL 16
- Redis 7

### Install

```bash
corepack enable
corepack prepare pnpm@9.4.0 --activate
pnpm install
```

### Configure environment

Copy `.env.example` to `.env` and configure the local database, Redis, cookie and authentication settings required by the services.

Never commit real credentials, tokens or production environment files.

### Start infrastructure and migrate

```bash
docker compose -f docker-compose.dev.yml up -d postgres redis
pnpm db:migrate
```

### Start the web stack

```bash
pnpm dev:web
```

The development command starts the Business Portal, Super Admin Portal, both APIs and the background worker.

| Service | Local URL |
|---|---|
| Business Portal | http://localhost:3000 |
| Super Admin Portal | http://localhost:3001 |
| Business API | http://localhost:4000 |
| Super Admin API | http://localhost:4001 |

## Quality and test commands

```bash
pnpm typecheck:web
pnpm lint:web
pnpm test:web
pnpm build:web
pnpm test:e2e
```

The Playwright suite uses already-running local services. It does not create, migrate or seed a test database. Authenticated workflow tests require the corresponding E2E environment variables and should run only against a dedicated test database.

See:
- [Acceptance test register](docs/testing/acceptance-test-register.md)
- [E2E test guide](apps/e2e/README.md)
- [Project understanding guide](docs/project-understanding-guide.md)

## Verification status and known boundaries

The current browser checks confirmed that the Recipes page loads, the branch inventory page loads and prompts the user to select a branch, and the Super Admin Audit page displays audit logs.

The latest Playwright run passed four smoke tests and failed three authenticated page/workflow checks. Those failures have not been represented as passing or as proof of completed end-to-end business workflows.

The following areas still require dedicated acceptance and security verification before production use:

- Full tenant provisioning and branch setup across both portals
- Complete inventory receiving, assignment and costing workflows
- Recipe-to-stock deduction and reconciliation
- Order and payment lifecycle
- Report reconciliation against source transactions
- Super Admin second-factor authentication and privileged access controls
- Production deployment, secrets management and external integrations

The Super Admin authentication implementation has a known MFA verification gap. It must not be treated as production-secure until that is corrected and independently tested.

## Project

Independently developed as a portfolio project by **Hussnain Muhammad**.

**Proprietary.** All rights reserved. No license to copy, distribute, sublicense or commercially use this software is granted by making the repository visible.
