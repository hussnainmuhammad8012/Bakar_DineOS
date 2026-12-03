# DineOS

**A multi-tenant restaurant operations platform for food businesses managing one or more branches.**

DineOS brings platform administration and restaurant operations into one system. It is organized around two web portals:

- **Super Admin Portal:** manages the DineOS platform, client businesses, plans, licenses, invoices, support tickets, fleet operations and platform audit activity.
- **Business Portal:** helps restaurant owners and staff manage brands, branches, menus, recipes, raw-material inventory, orders, payments, receipts and reports.

> **Project status:** Active portfolio project. The repository contains a broad set of business modules and supporting services. Full cross-portal workflows, financial calculations, tenant boundaries and privileged Super Admin security still require end-to-end acceptance testing. See the [acceptance test register](docs/testing/acceptance-test-register.md).

## Product overview

### Super Admin Portal
- Client/business account administration
- Subscription plans and licenses
- Platform dashboard and operational visibility
- Fleet/device operations
- Invoices and support tickets
- Platform audit activity
- Version and platform administration areas

### Business Portal
- Tenant, brand and branch context
- Role-aware dashboards and outlet visibility
- Menu categories, items and variants
- Recipes and ingredient definitions
- Raw-material catalogue and inventory movements
- Stock receiving, adjustments and purchasing-related operations
- Order monitoring, order details and receipts
- Reports and CSV exports
- Finance, approvals, audit and end-of-day areas

The exact availability of each action depends on implementation, user role, tenant configuration and release state. The acceptance register distinguishes existing screens from verified workflows.

## How it fits together

A client business (tenant) uses DineOS to manage one or more restaurant branches. The business defines its menu, connects sellable items to recipes, tracks the ingredients held at each branch, records customer orders and payments, and reviews operational reports. Authorized users can access only the tenant and outlets permitted by their role.

## Architecture

- **Web portals:** Next.js 14, React 18 and TypeScript.
- **Business API:** Fastify 4 and TypeScript for restaurant operations.
- **Super Admin API:** a separate Fastify service for platform administration.
- **Database:** PostgreSQL 16 with Drizzle ORM.
- **Cache and background jobs:** Redis 7 and BullMQ.
- **Validation:** Zod.
- **Monorepo:** pnpm workspaces and Turborepo.
- **Testing:** Vitest and Playwright.

### Main domain packages
- packages/db: database schema, migrations and tenant-aware database access.
- packages/auth: authentication and token utilities.
- packages/recipe-engine: recipe and ingredient-related domain logic.
- packages/tax-engine: tax and order calculation logic.
- packages/reports-engine: report definitions and query building.
- packages/validators: shared request validation contracts.

### Repository layout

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
      auth/                Authentication utilities
      db/                  Database schema and access
      recipe-engine/       Recipe and ingredient logic
      tax-engine/          Tax and order calculations
      reports-engine/      Reporting logic
      validators/          Shared validation
    docs/
      portfolio/           Portfolio and release notes
      testing/              Acceptance test register

## Local development

### Requirements
- Node.js 20+
- pnpm 9.4.0
- PostgreSQL 16
- Redis 7
- Docker Desktop (recommended)

### Install dependencies

    corepack enable
    corepack prepare pnpm@9.4.0 --activate
    pnpm install

### Configure environment

Copy .env.example to .env and configure local database, Redis, cookie and context-specific authentication settings. Never commit real credentials or share secret values.

### Start infrastructure and migrate

    docker compose -f docker-compose.dev.yml up -d postgres redis
    pnpm db:migrate

### Start the web applications and services

    pnpm dev:web

The development command starts the Business Portal, Super Admin Portal, both APIs and the worker.

| Application | Local address |
|---|---|
| Business Portal | http://localhost:3000 |
| Super Admin Portal | http://localhost:3001 |
| Business API | http://localhost:4000 |
| Super Admin API | http://localhost:4001 |

### Quality commands

    pnpm typecheck:web
    pnpm lint:web
    pnpm test:web
    pnpm build:web
    pnpm test:e2e

The web quality scripts currently target the business API, worker, Business Portal and selected shared packages. They do not establish that the Super Admin applications have passed the same checks. Playwright uses already-running local services and does not create, migrate or seed a test database.

## Testing and evidence

- [Acceptance test register](docs/testing/acceptance-test-register.md): scenarios, expected outcomes and execution status.
- [Project understanding guide](docs/project-understanding-guide.md): plain-English explanation of the business, modules, architecture and interview talking points.

Current browser evidence is limited to API health and login-page smoke checks. Branch creation, recipe-to-stock deduction, purchasing, order/payment lifecycle and report reconciliation must be tested against a dedicated synthetic database before being described as verified.

## Known release boundaries

- Super Admin authentication has a source-reviewed MFA bypass and insecure secret fallback that must be fixed before real privileged use.
- Full cross-portal tenant provisioning and branch setup need end-to-end verification.
- Recipe-to-stock deduction, weighted-average costing, purchasing, order/payment lifecycle and report reconciliation need database-backed acceptance evidence.
- The dashboard cancellation/second-approver flow was previously identified as incomplete.
- Realtime, external tax/payment/delivery integrations and production deployment require their own configuration and validation.
- A successful login-page smoke test is not proof of secure authentication or authorization.

## Project ownership

Independently developed as a portfolio project by **Hussnain Muhammad**.

**Proprietary.** All rights reserved. No license to copy, distribute, sublicense or commercially use this software is granted by making the repository visible.
