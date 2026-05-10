# DINE OS — Multi-Tenant Restaurant POS SaaS (Pakistan)

An offline-first, multi-tenant SaaS POS platform for Pakistani restaurants. Supports three ownership architectures (single-owner, partnership, franchise), full inventory + recipe deduction, FBR/PRA fiscal compliance, own-fleet + third-party delivery, KDS + kitchen printers, and a super-admin control plane.

## Architecture

- **Backend**: Node.js 20 + TypeScript + Fastify 4
- **Desktop POS**: Electron 30 + React 18 + Vite
- **Web Dashboard**: Next.js 14 (App Router)
- **Mobile**: React Native 0.74 + Expo SDK 51
- **Database**: PostgreSQL 16 (cloud) + SQLite/SQLCipher (local device)
- **Cache / Queues**: Redis 7.2 + BullMQ 5
- **ORM**: Drizzle ORM
- **Validation**: Zod 3
- **Monorepo**: pnpm workspaces + Turborepo

## Repository Structure

```
apps/
  api/              # Tenant API (Fastify)
  superadmin-api/   # Platform control plane (Fastify)
  web-dashboard/    # Owner/manager web app (Next.js)
  superadmin-web/   # Super-admin control panel (Next.js)
  pos-desktop/      # Cashier POS (Electron + React)
  kds-desktop/      # Kitchen Display System (Electron + React)
  mobile/           # Owner/manager mobile (React Native + Expo)
  worker/           # BullMQ background workers
packages/
  db/               # Drizzle schema + migrations + RLS
  types/            # Shared TypeScript types
  validators/       # Zod schemas for every API domain
  auth/             # JWT, RBAC, PIN hashing, license-key crypto
  sync-protocol/    # Sync envelope, ULID, HLC clock, conflict rules
  tax-engine/       # GST, service charge, FBR/PRA adapters
  recipe-engine/    # Inventory deduction, recipe resolution
  reports-engine/   # SQL builders for 45+ reports
  ui-pos/           # POS-optimized React components
  ui-dashboard/     # Dashboard React components (Tailwind + Radix)
  i18n/             # English + Urdu translations, RTL helpers
  logger/           # Pino wrapper with tenant/device context
  feature-flags/    # Feature flag evaluation
  printer/          # node-thermal-printer wrapper, ESC/POS templates
  websocket-events/ # Typed event names + payload schemas
  config/           # ESLint, Prettier, tsconfig-base
infra/
  docker/           # Dockerfiles per service
  compose/          # docker-compose.yml (dev)
  caddy/            # Caddyfile
  github-actions/   # Reusable workflow YAMLs
docs/
  adrs/             # Architecture Decision Records
  runbooks/         # On-call procedures
  api/              # OpenAPI 3.1 spec
  legal/            # Legal document stubs
```

## Prerequisites

- Node.js 20 LTS (`nvm use` or `fnm use`)
- pnpm 9 (`corepack enable && corepack prepare pnpm@9.4.0 --activate`)
- Docker + Docker Compose (for local Postgres, Redis, MinIO)

## Setup

```bash
# 1. Clone and install
git clone <repo-url> pos-platform
cd pos-platform
corepack enable
pnpm install

# 2. Configure environment
cp .env.example .env
# Edit .env — at minimum set DATABASE_URL, REDIS_URL, JWT_* keys

# 3. Start infrastructure
cd infra/compose
docker compose up -d postgres redis minio

# 4. Run migrations
pnpm --filter=@pos/db migrate

# 5. Start all services in dev mode
pnpm dev

# Or start individual apps:
pnpm --filter=api dev          # API on :4000
pnpm --filter=web-dashboard dev # Dashboard on :3000
```

## Development Commands

```bash
pnpm typecheck   # TypeScript check across all packages
pnpm lint        # ESLint across all packages
pnpm format      # Prettier format
pnpm test        # Vitest unit tests
pnpm build       # Production build (all packages)
```

## Multi-Tenancy

All tenant data is isolated via PostgreSQL Row-Level Security (RLS). Every tenant-scoped query runs inside a transaction with `SET LOCAL app.current_tenant_id = '<uuid>'`. The `withTenant()` helper in `@pos/db` enforces this — no raw queries outside the wrapper.

## Offline-First

Each POS device runs a local SQLCipher-encrypted SQLite database. A sync engine with Hybrid Logical Clocks (HLC) and idempotent push/pull handles synchronisation, including conflict resolution for up to 3-4 days of offline operation.

## License

Proprietary — Copyright © 2024 Royals Group. All rights reserved.
