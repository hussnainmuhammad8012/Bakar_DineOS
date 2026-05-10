# MASTER IMPLEMENTATION PLAN
## Multi-Tenant Offline-First Restaurant POS SaaS Platform (Pakistan)

> **Source of truth precedence**: `My decisions.md` (highest) > `POS_Master_Decision_Book.pdf` > `POS_Master_Analysis_v2.docx/.txt` (Pizza Planet baseline) > `POS_Business_Book.pdf` > `OPUS_MASTER_PROMPT.md`.
>
> Every decision in `My decisions.md` overrides any conflicting recommendation elsewhere. Where the user wrote "use best industry practices," this document records the chosen practice explicitly with no ambiguity.
>
> **Audience**: AI coding assistants and human developers implementing line-by-line. No assumptions. No TODOs. No "best practices" without naming the practice.

---

## TABLE OF CONTENTS

- Part 1 — System Overview & Technology Decisions
- Part 2 — Complete Database Schema
- Part 3 — Multi-Tenancy Architecture
- Part 4 — Authentication & Authorization *(coming in next commit)*
- Part 5 — Offline-First Architecture & Sync Engine *(coming)*
- Part 6 — API Design *(coming)*
- Part 7 — Electron.js POS App *(coming)*
- Part 8 — Web Dashboard (Next.js) *(coming)*
- Part 9 — Mobile App (React Native) *(coming)*
- Part 10 — FBR/PRA Compliance Module *(coming)*
- Part 11 — Inventory & Recipe System *(coming)*
- Part 12 — Delivery Integration *(coming)*
- Part 13 — Security Architecture *(coming)*
- Part 14 — Complete Reports Module (45+) *(coming)*
- Part 15 — UI/UX Design System *(coming)*
- Part 16 — WebSocket Event System *(coming)*
- Part 17 — Notification System *(coming)*
- Part 18 — Testing Strategy *(coming)*
- Part 19 — Deployment & DevOps *(coming)*
- Part 20 — MVP Definition & Roadmap *(coming)*
- Part 21 — Licensing & Legal *(coming)*

---

# PART 1 — SYSTEM OVERVIEW & TECHNOLOGY DECISIONS

## 1.0 Product One-Liner

A multi-tenant, offline-first SaaS POS platform for Pakistani restaurants supporting three ownership architectures (single-owner, partnership, franchise), full inventory + recipe deduction, FBR/PRA fiscal compliance (toggleable), own-fleet + third-party delivery (Foodpanda/Careem/Cheetay), KDS + kitchen printers, with a super-admin control plane that can provision tenants, verify devices via license keys, toggle every module per client, and audit every action.

## 1.1 Monorepo Structure

**Tool: pnpm workspaces + Turborepo**. Chosen over Nx because Turborepo has lower configuration overhead, native pnpm caching, and remote cache support via Vercel free tier. Nx's extra generators are unnecessary for our package count (~15).

```
pos-platform/
├── apps/
│   ├── api/                    # Node.js + Fastify backend (tenant API)
│   ├── superadmin-api/         # Separate Node.js + Fastify (platform control plane)
│   ├── web-dashboard/          # Next.js 14 (owner/manager web app)
│   ├── superadmin-web/         # Next.js 14 (your company's control panel)
│   ├── pos-desktop/            # Electron + React + Vite (cashier POS)
│   ├── kds-desktop/            # Electron + React (kitchen display, shares packages with pos-desktop)
│   ├── mobile/                 # React Native + Expo (owner/manager mobile)
│   └── worker/                 # BullMQ workers (FBR retry, sync, reports, notifications)
├── packages/
│   ├── db/                     # Drizzle ORM schema + migrations + RLS policies
│   ├── types/                  # Shared TypeScript types (generated from Drizzle + Zod)
│   ├── validators/             # Zod schemas for every API request/response
│   ├── auth/                   # JWT, RBAC, PIN hashing, license-key crypto
│   ├── sync-protocol/          # Sync envelope, ULID, HLC clock, conflict rules
│   ├── tax-engine/             # GST, service charge, FBR/PRA adapters
│   ├── recipe-engine/          # Inventory deduction, recipe resolution
│   ├── reports-engine/         # Shared SQL builders for 45+ reports
│   ├── ui-pos/                 # POS-optimized React components (large touch targets)
│   ├── ui-dashboard/           # Dashboard React components (Tailwind + Radix primitives)
│   ├── i18n/                   # English + Urdu translations, RTL helpers
│   ├── logger/                 # Pino wrapper with tenant_id/device_id context
│   ├── feature-flags/          # Read/evaluate client_feature_overrides
│   ├── printer/                # node-thermal-printer wrapper, ESC/POS templates
│   ├── websocket-events/       # Typed event names + payload schemas
│   └── config/                 # eslint-config, tsconfig-base, prettier-config
├── infra/
│   ├── docker/                 # Dockerfiles per app
│   ├── compose/                # docker-compose.yml (dev), docker-compose.prod.yml
│   ├── github-actions/         # Reusable workflow YAMLs
│   └── terraform/              # Hetzner provisioning (optional, post-MVP)
├── docs/
│   ├── runbooks/               # On-call procedures
│   ├── adrs/                   # Architecture Decision Records
│   └── api/                    # OpenAPI 3.1 spec
├── .env.example                # Every variable documented (see Part 12)
├── pnpm-workspace.yaml
├── turbo.json
├── package.json
└── tsconfig.base.json
```

**Package naming**: `@pos/<package>` for internal, e.g. `@pos/db`, `@pos/auth`. Apps are unscoped folder names (not published).

## 1.2 Programming Languages & Runtimes

| Layer | Choice | Version | Rationale |
|---|---|---|---|
| Backend API | Node.js + TypeScript + Fastify | Node 20 LTS, TS 5.4, Fastify 4 | Fastify has 2x throughput of Express, native schema validation via JSON Schema/Zod, hooks model fits multi-tenant middleware. Single language across stack reduces hiring/maintenance burden. |
| Desktop POS | Electron 30 + React 18 + Vite + TypeScript | Electron 30, React 18.3 | Electron is the only mature cross-platform desktop framework with proven offline POS deployments (Square uses Electron variants). Tauri rejected: Rust learning curve, immature SQLCipher bindings. |
| Web Dashboard | Next.js 14 (App Router) + TypeScript | Next 14.2 | Server components for heavy report rendering, built-in API routes, SSR for SEO of marketing pages, Vercel-compatible. |
| Mobile | React Native 0.74 + Expo SDK 51 + TypeScript | RN 0.74, Expo 51 | Expo EAS Build avoids native toolchain setup; OTA updates via EAS Update; shares React patterns with web. |
| ORM | **Drizzle ORM** | drizzle-orm 0.30+ | Chosen over Prisma: (1) zero-runtime overhead, (2) native SQL passthrough for complex report queries, (3) lightweight, no separate query engine binary, (4) first-class RLS support via `sql\`...\``, (5) generates plain SQL migrations we can hand-edit. Prisma's RLS story requires raw SQL hacks. |
| Validation | Zod | 3.23+ | Single source of truth for runtime + compile-time types, integrates with Fastify and Drizzle. |

**TypeScript `tsconfig.base.json`**:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "exactOptionalPropertyTypes": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "verbatimModuleSyntax": true,
    "forceConsistentCasingInFileNames": true
  }
}
```

**Why NOT other languages**:
- **Python/Django**: GIL hurts WebSocket fan-out; weaker TypeScript ecosystem in frontend means duplicated types.
- **Java/Spring**: Heavy JVM footprint on a $20/month VPS is wasteful at MVP scale.
- **PHP/Laravel**: No native WebSocket story (requires extra Swoole/Reverb), weaker offline-first tooling.
- **Go**: Excellent for backend but no shared types with React frontend; doubles maintenance.

## 1.3 Database Architecture

### Primary cloud database: **PostgreSQL 16**

- Version 16 chosen for: logical replication improvements, `pg_stat_io` for tuning, SQL/JSON path enhancements used in audit log queries.
- Single primary, one streaming replica for reports (read-only routing via `@pos/db` connection selector).
- All tables in default `public` schema; tenant isolation via Row-Level Security (Part 3), **not** per-tenant schemas — matches user decision: "Shared database, shared schema, no schema changes, just separation of clients data."

### Local device database: **SQLite 3.45 + SQLCipher**

- One file per device: `%APPDATA%/PosPlatform/pos.db` (Windows), `~/Library/Application Support/PosPlatform/pos.db` (macOS).
- Encryption key: derived via PBKDF2-HMAC-SHA256 from `(license_key || device_fingerprint || hardcoded_pepper)`, 250k iterations. Pepper rotated only on major versions.
- Driver: `better-sqlite3` (synchronous; justified in Part 7 — Electron main process, single-writer pattern).
- Schema is a **subset** of cloud schema: only operational tables needed offline (orders, order_items, menu cache, users, tables, payments, kitchen_tickets, sync_queue, audit_logs_local). Reports, super-admin tables, and historical data >30 days never live on the device.

### Cache: **Redis 7.2**

Use cases:
1. **Sessions**: JWT refresh-token blocklist (jti), super-admin session store.
2. **Pub/Sub**: Socket.io adapter for multi-server WebSocket broadcast.
3. **Rate limiting**: sliding-window counters per IP, per user, per tenant.
4. **Sync queues**: BullMQ-backed (FBR retry, inventory deduction, report generation, WhatsApp send).
5. **Hot cache**: menu snapshot per outlet (TTL 5 min, invalidated on menu version bump), feature-flag evaluation cache (TTL 1 min).
6. **Idempotency keys**: 24h TTL for order-creation idempotency.
7. **Heartbeat ledger**: `branch:heartbeat:<outlet_id>` keys with 5-min TTL — absence = offline.

### Search: **PostgreSQL full-text search (tsvector)**

Meilisearch rejected at MVP: extra infra, sync complexity, and our search needs (find bills by phone/PLT#, find menu items, find customers) are easily served by PostgreSQL `tsvector` + `pg_trgm` indexes. Re-evaluate at >100 tenants.

### Connection pooling: **PgBouncer (transaction mode)**

- One PgBouncer per API server, pool size = `(num_cpu * 2) + effective_spindles`. For a 4-vCPU API box: 10 server connections per pool.
- Transaction mode (not session mode): RLS uses `set_config(..., true)` (transaction-scoped) — works correctly under transaction pooling.
- Prepared statements disabled in transaction mode; Drizzle configured with `prepare: false` on the pgbouncer URL.
- Direct (non-pooled) URL exposed only to migrations and the worker doing long transactions.

## 1.4 Real-Time Infrastructure

### Cloud: **Socket.io 4 on Node.js + Redis adapter**

- Why Socket.io over native ws: automatic reconnect, room semantics for tenant/outlet/device scoping, fallback to long-polling for crappy Pakistani 3G networks.
- Redis adapter (`@socket.io/redis-adapter`) enables horizontal scale.

### Local network fallback: **mDNS + local Socket.io server**

- POS desktop app embeds a Socket.io server bound to LAN IP.
- KDS devices and customer-facing displays discover via mDNS (`_pos._tcp.local`) using the `bonjour-service` package.
- When cloud is reachable: cloud Socket.io is authoritative; LAN socket mirrors events for low-latency kitchen routing.
- When cloud is unreachable: LAN socket is sole channel; events queue for cloud replay on reconnect.

### Event schema design

All events typed in `@pos/websocket-events`. Naming convention: `domain:action` (e.g., `order:created`, `kitchen:ticket_bumped`). Full catalog in Part 16.

## 1.5 Background Jobs: **BullMQ 5 on Redis**

Queues (all defined in `apps/worker/src/queues/`):

| Queue | Concurrency | Retry strategy | DLQ |
|---|---|---|---|
| `fbr-submission` | 5 | Exponential 1s→2h, 10 attempts over 72h | `fbr-failed` |
| `sync-ingest` | 20 | Exponential 500ms→30s, 5 attempts | `sync-poison` |
| `inventory-deduction` | 10 | Linear 1s, 3 attempts | `inventory-failed` |
| `report-generation` | 3 | None (user-triggered) | n/a |
| `scheduled-reports` | 2 | 1h, 3 attempts | `scheduled-reports-failed` |
| `whatsapp-send` | 5 | Exponential 5s→1h, 6 attempts | `whatsapp-failed` |
| `email-send` | 5 | Same as whatsapp | `email-failed` |
| `sms-send` | 5 | Same as whatsapp | `sms-failed` |
| `audit-log-archive` | 1 | None | n/a |
| `low-stock-alert` | 5 | None | n/a |
| `branch-offline-detect` | 1 (cron) | None | n/a |
| `shift-hour-enforcement` | 1 (cron) | None | n/a |

DLQs are inspected via Bull Board (mounted at `/admin/queues` on superadmin-api, IP-whitelisted).

## 1.6 File Storage & CDN: **Cloudflare R2**

- Buckets: `pos-receipts`, `pos-menu-images`, `pos-backups`, `pos-exports`.
- R2 chosen over S3: zero egress fees (we serve receipts back to clients constantly), $0.015/GB storage, S3-compatible API.
- Cloudflare CDN in front for menu images (cached 1h, purged on item update).
- Object versioning enabled on `pos-backups` (30-day retention).
- Signed URLs (1h expiry) for receipt downloads from dashboard.

## 1.7 Cloud Infrastructure

### Provider: **Hetzner Cloud (Helsinki region, fsn1/hel1)**

Ping data (Lahore → Helsinki vs Singapore):
- Helsinki: ~140ms median (via PCCW backbone)
- Singapore: ~95ms median (via PTCL → SMW5)

Despite Singapore being faster, **Hetzner is chosen** for:
- 4–5x cheaper compute (CCX13 = €13/month for 2vCPU/8GB vs DO Singapore $48/month equivalent).
- 20TB egress included.
- 140ms is acceptable since the POS is offline-first; only sync and dashboard care about latency, and dashboard users are humans (not sub-100ms-sensitive).
- Mitigation for sync: batch sync requests so latency is amortized.

**If a client demands sub-100ms**, fallback is DigitalOcean Singapore as a secondary region; the architecture is region-agnostic (PostgreSQL + Redis + Node).

### Containerization & orchestration

- **Development**: Docker Compose (Postgres, Redis, MinIO-as-R2-stub, API, worker, dashboard).
- **Production**: Single-host **Docker Compose with systemd unit** until ~50 tenants. Migrate to **Docker Swarm** (not Kubernetes) at the 50-tenant threshold. K8s rejected at this scale: operator burden exceeds value when one engineer is on call.
- Production hosts: one CCX23 (4 vCPU/16GB) for API+worker, one CCX13 for Postgres, one CX22 for Redis. Total ~€60/month at MVP.

### CI/CD: **GitHub Actions**

Pipeline stages (full YAML in Part 19):
1. Install (pnpm with cache)
2. Type-check (`tsc --noEmit` per package via Turborepo)
3. Lint (eslint + prettier --check)
4. Unit tests (Vitest)
5. Build (Turborepo, outputs cached)
6. Docker image build (multi-stage, distroless base)
7. Push to GHCR
8. Deploy to staging (SSH + docker compose pull && up -d)
9. Smoke tests (Playwright against staging)
10. Manual gate → production deploy

### Observability

| Concern | Tool | Notes |
|---|---|---|
| Errors | Sentry | DSN per app; PII scrubbing on `customer_phone`, `pin`, `password`. |
| Uptime | BetterStack | 60s checks on `/health`, `/api/v1/health`, public marketing site. |
| Metrics | Prometheus + Grafana | Node exporter, postgres_exporter, redis_exporter, custom app metrics via `prom-client`. |
| Logs | Loki + Promtail | Loki chosen over CloudWatch: self-hosted on the same Hetzner box, integrates with Grafana, no per-GB ingestion fee. |
| Tracing | OpenTelemetry → Grafana Tempo | Optional, post-MVP. |
| APM | Sentry Performance | Built into Sentry SDK. |

Dashboards: API p50/p95/p99, DB connection pool saturation, Redis memory, BullMQ queue depth per queue, sync queue depth per device, FBR success rate (rolling 1h), branch online/offline count.

## 1.8 Security Infrastructure

- **Secrets**: `.env` files in dev (gitignored, `.env.example` checked in). Production: **Doppler** (chosen over Vault — simpler, no self-host burden, free tier covers our team size). Secrets injected at container start via `doppler run`.
- **Reverse proxy**: **Caddy 2** chosen over Nginx — automatic Let's Encrypt, simpler config, HTTP/3 by default. Config in Part 13.
- **DDoS / WAF**: Cloudflare proxy in front of Caddy (free tier). Rate-limit rules in Cloudflare for `/api/auth/*`.
- **Intrusion detection**: Fail2ban with custom jail for `/api/auth/login` (5 fails/15min → 1h ban) and `/api/superadmin/*` (3 fails/5min → 24h ban).
- **OS hardening**: Ubuntu 24.04 LTS, unattended-upgrades, SSH key-only, ufw default-deny, only 80/443/22 open.

## 1.9 Development Tools

- **Package manager**: **pnpm 9** — content-addressable store saves disk + install time across the monorepo; strict peer-dep handling catches bugs npm/yarn hide.
- **Lint/format**: ESLint 9 (flat config) + Prettier 3 + `@typescript-eslint`. Shared in `@pos/config`.
- **Testing**:
  - **Vitest** for unit (faster than Jest, native ESM, zero config with Vite).
  - **Playwright** for E2E (web dashboard + Electron — Playwright supports Electron natively).
  - **k6** for load tests (scenarios in Part 18).
  - **Testcontainers** for integration tests (real Postgres, real Redis).
- **API docs**: OpenAPI 3.1 generated from Zod schemas via `zod-to-openapi`; served at `/docs` (Swagger UI) on each API.
- **Migrations**: Drizzle Kit (`drizzle-kit generate` → SQL migrations checked into `packages/db/migrations`). Hand-edited for RLS policies and complex constraints.
- **Git hygiene**: Husky + lint-staged (pre-commit: prettier + eslint --fix + tsc on changed packages). Conventional Commits enforced via commitlint.

---

# PART 2 — COMPLETE DATABASE SCHEMA

## 2.0 Schema-Wide Conventions

1. **Primary keys**: `id UUID PRIMARY KEY DEFAULT gen_random_uuid()` for cloud-first records; `id TEXT PRIMARY KEY` (ULID) for records that may originate offline on a device. ULIDs are 26-char Crockford base32, lexicographically sortable by creation time, conflict-free across devices (Part 5.2).
2. **Tenant column**: every tenant-scoped table has `tenant_id UUID NOT NULL REFERENCES clients(id) ON DELETE RESTRICT`. Indexed first in every composite index.
3. **Audit columns** on every table: `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `created_by UUID REFERENCES users(id)`, `updated_by UUID REFERENCES users(id)`. Updated via trigger `set_updated_at()`.
4. **Soft delete**: tables that need it carry `deleted_at TIMESTAMPTZ`, `deleted_by UUID`, `deleted_reason TEXT`. RLS policy excludes `deleted_at IS NOT NULL` from default reads. Per user decision: staff blocking and deletions are soft, history preserved.
5. **Sync columns** on offline-capable tables: `device_id UUID`, `local_id TEXT` (ULID generated on device), `synced_at TIMESTAMPTZ`, `sync_version BIGINT NOT NULL DEFAULT 1`, `hlc_timestamp TEXT NOT NULL` (Hybrid Logical Clock; see Part 5.3).
6. **Money**: `NUMERIC(14,2)` for PKR amounts (supports up to 999 billion rupees). Never `FLOAT`. Currency is implicit PKR at MVP; `currency_code CHAR(3)` column reserved for v2.
7. **Enums**: Postgres native `CREATE TYPE ... AS ENUM (...)` for stable enums. Variable lists (e.g., role names) use lookup tables.
8. **Timestamps**: always `TIMESTAMPTZ` stored as UTC. Conversion to PKT (Asia/Karachi) happens in app layer or via `AT TIME ZONE 'Asia/Karachi'` in reports.
9. **JSONB** used for flexible config blobs (theme, feature overrides, kitchen routing rules). All JSONB columns have GIN indexes when queried.
10. **Naming**: snake_case tables and columns; plural table names (`orders`, not `order`); FK columns named `<referenced_table_singular>_id`.

## 2.1 Super Admin Domain

```sql
-- Platform staff (your company)
CREATE TABLE superadmin_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email CITEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,                   -- bcrypt cost 12
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner','support','billing','readonly')),
  totp_secret TEXT,                              -- encrypted (AES-256-GCM)
  totp_enabled BOOLEAN NOT NULL DEFAULT false,
  ip_whitelist INET[] NOT NULL DEFAULT '{}',
  failed_login_count INT NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  last_login_at TIMESTAMPTZ,
  last_login_ip INET,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_superadmin_users_active ON superadmin_users(is_active) WHERE is_active;

CREATE TYPE subscription_billing_cycle AS ENUM ('monthly','quarterly','yearly');
CREATE TYPE subscription_status AS ENUM ('trial','active','past_due','suspended','cancelled');

CREATE TABLE subscription_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,                     -- e.g. 'starter', 'growth', 'enterprise'
  display_name TEXT NOT NULL,
  description TEXT,
  base_price_pkr NUMERIC(14,2) NOT NULL,
  per_branch_price_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  per_device_price_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  max_branches INT,                              -- NULL = unlimited
  max_devices_per_branch INT,
  default_billing_cycle subscription_billing_cycle NOT NULL DEFAULT 'monthly',
  is_active BOOLEAN NOT NULL DEFAULT true,
  is_public BOOLEAN NOT NULL DEFAULT true,       -- false = custom plan for one client
  feature_defaults JSONB NOT NULL DEFAULT '{}',  -- {feature_key: bool}
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Master list of toggleable features/modules
CREATE TABLE feature_flags (
  key TEXT PRIMARY KEY,                          -- e.g. 'fbr_compliance', 'loyalty_program', 'foodpanda_integration'
  display_name TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,                        -- 'compliance','delivery','loyalty','reports','payments','inventory'
  default_enabled BOOLEAN NOT NULL DEFAULT true, -- per user decision: report flags default ON
  applies_to_arch TEXT[] NOT NULL DEFAULT ARRAY['A','B','C'],
  requires_plan_codes TEXT[],                    -- minimum plan that includes this; NULL = available on all
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Per-client overrides; if no row, fall back to plan default, then feature_flag default
CREATE TABLE client_feature_overrides (
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  feature_key TEXT NOT NULL REFERENCES feature_flags(key) ON DELETE CASCADE,
  is_enabled BOOLEAN NOT NULL,
  reason TEXT,
  set_by UUID REFERENCES superadmin_users(id),
  set_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (client_id, feature_key)
);

CREATE TABLE platform_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
  invoice_number TEXT UNIQUE NOT NULL,           -- 'PLT-INV-2026-000123'
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  subtotal_pkr NUMERIC(14,2) NOT NULL,
  tax_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_pkr NUMERIC(14,2) NOT NULL,
  amount_paid_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('draft','sent','paid','overdue','cancelled','refunded')),
  due_date DATE NOT NULL,
  paid_at TIMESTAMPTZ,
  payment_method TEXT,
  payment_reference TEXT,
  line_items JSONB NOT NULL,                     -- [{desc, qty, unit_price, total}]
  pdf_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_platform_invoices_client_status ON platform_invoices(client_id, status);
CREATE INDEX idx_platform_invoices_due_date ON platform_invoices(due_date) WHERE status IN ('sent','overdue');

-- Append-only platform audit; super admin reads ANY client's actions here
CREATE TABLE platform_audit_logs (
  id BIGSERIAL PRIMARY KEY,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  actor_type TEXT NOT NULL CHECK (actor_type IN ('superadmin','client_user','system','device')),
  actor_id UUID,
  client_id UUID REFERENCES clients(id),
  outlet_id UUID,
  module TEXT NOT NULL,                          -- 'orders','users','menu','payments','settings','inventory'...
  action TEXT NOT NULL,                          -- 'create','update','delete','void','refund','login','block_user'...
  resource_type TEXT,
  resource_id TEXT,
  before_state JSONB,
  after_state JSONB,
  ip_address INET,
  user_agent TEXT,
  request_id UUID,
  metadata JSONB NOT NULL DEFAULT '{}'
);
CREATE INDEX idx_platform_audit_client_time ON platform_audit_logs(client_id, occurred_at DESC);
CREATE INDEX idx_platform_audit_module_time ON platform_audit_logs(client_id, module, occurred_at DESC);
CREATE INDEX idx_platform_audit_actor ON platform_audit_logs(actor_id, occurred_at DESC);
-- No UPDATE/DELETE permissions granted (Part 13.3)

CREATE TYPE ticket_status AS ENUM ('open','pending_client','pending_support','resolved','closed');
CREATE TYPE ticket_priority AS ENUM ('low','normal','high','urgent');

CREATE TABLE support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number TEXT UNIQUE NOT NULL,            -- 'TKT-2026-00042'
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  opened_by_user_id UUID,                        -- could be client user or superadmin
  assigned_to_superadmin_id UUID REFERENCES superadmin_users(id),
  subject TEXT NOT NULL,
  category TEXT NOT NULL,
  priority ticket_priority NOT NULL DEFAULT 'normal',
  status ticket_status NOT NULL DEFAULT 'open',
  first_response_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ,
  closed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_tickets_client_status ON support_tickets(client_id, status);
CREATE INDEX idx_tickets_assigned ON support_tickets(assigned_to_superadmin_id, status);

CREATE TABLE support_ticket_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  author_type TEXT NOT NULL CHECK (author_type IN ('client_user','superadmin','system')),
  author_id UUID,
  body TEXT NOT NULL,
  attachments JSONB NOT NULL DEFAULT '[]',
  is_internal BOOLEAN NOT NULL DEFAULT false,    -- superadmin-only notes
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_ticket_messages_ticket ON support_ticket_messages(ticket_id, created_at);

-- Snapshot of latest heartbeat per branch (denormalized for fast fleet view)
CREATE TABLE branch_online_status (
  outlet_id UUID PRIMARY KEY REFERENCES outlets(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  is_online BOOLEAN NOT NULL DEFAULT false,
  last_heartbeat_at TIMESTAMPTZ,
  last_online_at TIMESTAMPTZ,
  last_offline_at TIMESTAMPTZ,
  active_devices_count INT NOT NULL DEFAULT 0,
  consecutive_offline_minutes INT NOT NULL DEFAULT 0,
  alert_sent_owner BOOLEAN NOT NULL DEFAULT false,
  alert_sent_superadmin BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_branch_status_client ON branch_online_status(client_id, is_online);

CREATE TABLE app_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  app_name TEXT NOT NULL CHECK (app_name IN ('pos-desktop','kds-desktop','mobile','web-dashboard')),
  version_semver TEXT NOT NULL,                  -- '1.4.2'
  release_channel TEXT NOT NULL CHECK (release_channel IN ('stable','beta','canary')),
  released_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  download_url TEXT,                             -- R2 signed URL pattern
  sha256_checksum TEXT,
  release_notes TEXT,
  is_minimum_required BOOLEAN NOT NULL DEFAULT false,  -- forces auto-update
  is_yanked BOOLEAN NOT NULL DEFAULT false,
  UNIQUE (app_name, version_semver, release_channel)
);
```

**Capacity**: `platform_audit_logs` is the largest table by far. Estimate: 100 clients × 5 outlets × 200 audit-worthy actions/day = 100k rows/day = 36M rows/year. Partition by month after year 1 (`PARTITION BY RANGE (occurred_at)`).

## 2.2 Tenant / Client Domain

```sql
CREATE TYPE client_status AS ENUM ('onboarding','active','suspended','cancelled');
CREATE TYPE ownership_arch AS ENUM ('A_single_owner','B_partnership','C_franchise');

CREATE TABLE clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  legal_name TEXT NOT NULL,
  display_name TEXT NOT NULL,
  ntn TEXT,                                      -- National Tax Number (FBR)
  strn TEXT,                                     -- Sales Tax Registration Number
  cnic_of_owner TEXT,                            -- if sole proprietor
  primary_contact_name TEXT NOT NULL,
  primary_contact_phone TEXT NOT NULL,
  primary_contact_email CITEXT NOT NULL,
  billing_email CITEXT NOT NULL,
  ownership_arch ownership_arch NOT NULL,
  subscription_plan_id UUID NOT NULL REFERENCES subscription_plans(id),
  subscription_status subscription_status NOT NULL DEFAULT 'trial',
  subscription_started_at TIMESTAMPTZ,
  trial_ends_at TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  custom_pricing_pkr NUMERIC(14,2),              -- override plan base price
  max_branches_override INT,                     -- override plan limit
  status client_status NOT NULL DEFAULT 'onboarding',
  suspended_reason TEXT,
  province TEXT,                                 -- 'punjab','sindh','kpk','balochistan','islamabad'
  default_timezone TEXT NOT NULL DEFAULT 'Asia/Karachi',
  default_locale TEXT NOT NULL DEFAULT 'en-PK',
  notes_internal TEXT,                           -- superadmin-only notes
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_superadmin UUID REFERENCES superadmin_users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_clients_status ON clients(status);
CREATE INDEX idx_clients_subscription ON clients(subscription_status, current_period_end);

CREATE TABLE client_settings (
  client_id UUID PRIMARY KEY REFERENCES clients(id) ON DELETE CASCADE,
  default_gst_pct NUMERIC(5,2) NOT NULL DEFAULT 0,
  default_service_charge_pct NUMERIC(5,2) NOT NULL DEFAULT 0,
  rounding_strategy TEXT NOT NULL DEFAULT 'nearest_1' CHECK (rounding_strategy IN ('none','nearest_1','nearest_5','nearest_10')),
  business_day_cutover_hour SMALLINT NOT NULL DEFAULT 4 CHECK (business_day_cutover_hour BETWEEN 0 AND 23),
  enforce_shift_hour_login BOOLEAN NOT NULL DEFAULT true,
  pin_lockout_threshold SMALLINT NOT NULL DEFAULT 5,
  pin_lockout_minutes SMALLINT NOT NULL DEFAULT 15,
  cash_variance_alert_threshold_pkr NUMERIC(14,2) NOT NULL DEFAULT 200,
  high_void_alert_pct NUMERIC(5,2) NOT NULL DEFAULT 5.00,
  large_discount_alert_threshold_pkr NUMERIC(14,2) NOT NULL DEFAULT 500,
  receipt_footer_text TEXT,
  receipt_show_qr BOOLEAN NOT NULL DEFAULT true,
  whatsapp_enabled BOOLEAN NOT NULL DEFAULT false,
  loyalty_enabled BOOLEAN NOT NULL DEFAULT false,
  reviews_enabled BOOLEAN NOT NULL DEFAULT false,
  fbr_enabled BOOLEAN NOT NULL DEFAULT false,
  pra_enabled BOOLEAN NOT NULL DEFAULT false,
  -- KDS vs printer choice can be per-outlet (see outlets table); these are defaults
  default_kitchen_routing TEXT NOT NULL DEFAULT 'printer' CHECK (default_kitchen_routing IN ('kds','printer','both')),
  raw_settings JSONB NOT NULL DEFAULT '{}',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE brands (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  logo_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, slug)
);
CREATE INDEX idx_brands_tenant ON brands(tenant_id) WHERE is_active;

CREATE TABLE brand_settings (
  brand_id UUID PRIMARY KEY REFERENCES brands(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL,                       -- denormalized for RLS
  receipt_template_id UUID,                      -- FK declared after receipt_templates created
  primary_color TEXT,
  secondary_color TEXT,
  custom_css TEXT,
  social_links JSONB NOT NULL DEFAULT '{}',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TYPE outlet_status AS ENUM ('active','inactive','suspended','closed');

CREATE TABLE outlets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
  brand_id UUID NOT NULL REFERENCES brands(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  code TEXT NOT NULL,                            -- short code for receipts: 'JT-DHAS'
  address_line1 TEXT NOT NULL,
  address_line2 TEXT,
  city TEXT NOT NULL,
  province TEXT NOT NULL,
  postal_code TEXT,
  geo_lat NUMERIC(9,6),
  geo_lng NUMERIC(9,6),
  phone TEXT,
  ntn_override TEXT,                             -- if outlet has its own NTN
  strn_override TEXT,
  status outlet_status NOT NULL DEFAULT 'active',
  timezone TEXT NOT NULL DEFAULT 'Asia/Karachi',
  business_day_cutover_hour SMALLINT,            -- NULL = inherit from client_settings
  kitchen_routing TEXT CHECK (kitchen_routing IN ('kds','printer','both')),
  fbr_pos_id TEXT,                               -- FBR-issued POS ID for this outlet
  fbr_enabled BOOLEAN,                           -- NULL = inherit; required ON for FBR submission
  province_tax_authority TEXT CHECK (province_tax_authority IN ('PRA','SRB','KPRA','BRA','ICT')),
  opening_balance_float_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);
CREATE INDEX idx_outlets_tenant_status ON outlets(tenant_id, status);
CREATE INDEX idx_outlets_brand ON outlets(brand_id);

CREATE TABLE outlet_operating_hours (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),  -- 0=Sunday
  opens_at TIME NOT NULL,
  closes_at TIME NOT NULL,                       -- can be > 24h logically; if next-day, store as e.g. 02:00 with crosses_midnight=true
  crosses_midnight BOOLEAN NOT NULL DEFAULT false,
  is_closed BOOLEAN NOT NULL DEFAULT false,
  effective_from DATE,
  effective_to DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_op_hours_outlet ON outlet_operating_hours(outlet_id, day_of_week);

CREATE TABLE outlet_tax_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  name TEXT NOT NULL,                            -- 'Dine-In GST', 'Takeaway GST'
  applies_to_order_types TEXT[] NOT NULL,        -- ['dine_in','takeaway','delivery']
  gst_pct NUMERIC(5,2) NOT NULL DEFAULT 0,
  service_charge_pct NUMERIC(5,2) NOT NULL DEFAULT 0,
  is_default BOOLEAN NOT NULL DEFAULT false,
  effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
  effective_to DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_tax_profiles_outlet ON outlet_tax_profiles(outlet_id);

CREATE TYPE license_status AS ENUM ('issued','activated','revoked','expired');

CREATE TABLE license_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  key_value TEXT UNIQUE NOT NULL,                -- 'POS-AAAA-BBBB-CCCC-DDDD' (HMAC-SHA256 signed)
  key_signature TEXT NOT NULL,                   -- separate HMAC for verification
  issued_to_device_label TEXT,                   -- 'Counter 1', 'Kitchen 1'
  issued_by_superadmin UUID REFERENCES superadmin_users(id),
  issued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  activated_at TIMESTAMPTZ,
  activated_device_id UUID,                      -- FK to devices, set on activation
  expires_at TIMESTAMPTZ,                        -- aligns with subscription period
  status license_status NOT NULL DEFAULT 'issued',
  revoked_at TIMESTAMPTZ,
  revoked_reason TEXT,
  revoked_by_superadmin UUID REFERENCES superadmin_users(id)
);
CREATE INDEX idx_license_outlet_status ON license_keys(outlet_id, status);

CREATE TYPE device_kind AS ENUM ('pos','kds','customer_display','manager_tablet','printer_bridge');

CREATE TABLE devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  license_key_id UUID NOT NULL REFERENCES license_keys(id) ON DELETE RESTRICT,
  device_kind device_kind NOT NULL,
  device_label TEXT NOT NULL,
  fingerprint_hash TEXT NOT NULL,                -- SHA-256(MAC + CPU_ID + DISK_SERIAL)
  os_name TEXT,
  os_version TEXT,
  app_version TEXT,
  registered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at TIMESTAMPTZ,
  last_seen_ip INET,
  is_active BOOLEAN NOT NULL DEFAULT true,
  deactivated_at TIMESTAMPTZ,
  deactivated_reason TEXT,
  UNIQUE (license_key_id, fingerprint_hash)
);
CREATE INDEX idx_devices_outlet_active ON devices(outlet_id, is_active);

-- High-frequency table; partitioned by month
CREATE TABLE device_heartbeats (
  id BIGSERIAL,
  device_id UUID NOT NULL,
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  is_online BOOLEAN NOT NULL DEFAULT true,
  app_version TEXT,
  pending_sync_count INT NOT NULL DEFAULT 0,
  battery_pct SMALLINT,
  network_type TEXT,                             -- 'wifi','ethernet','cellular','offline'
  metrics JSONB NOT NULL DEFAULT '{}',
  PRIMARY KEY (id, occurred_at)
) PARTITION BY RANGE (occurred_at);
CREATE INDEX idx_heartbeats_device_time ON device_heartbeats(device_id, occurred_at DESC);

CREATE TABLE registers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  device_id UUID REFERENCES devices(id) ON DELETE SET NULL,
  name TEXT NOT NULL,                            -- 'Counter 1'
  starting_bill_number INT NOT NULL DEFAULT 1,
  current_bill_number INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_registers_outlet ON registers(outlet_id, is_active);
```

## 2.3 Business Day Domain

The business day is the operational anchor (per user decision and Pizza Planet baseline: "New Date → Start Date" cycle).

```sql
CREATE TYPE business_day_status AS ENUM ('draft','open','closed','locked');

CREATE TABLE business_days (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE RESTRICT,
  business_date DATE NOT NULL,                   -- the calendar date this day represents
  status business_day_status NOT NULL DEFAULT 'draft',
  opened_at TIMESTAMPTZ,                         -- 'New Date' click
  started_at TIMESTAMPTZ,                        -- 'Start Date' click
  closed_at TIMESTAMPTZ,
  locked_at TIMESTAMPTZ,                         -- once locked, no more edits even by manager
  opening_cash_float_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  closing_cash_counted_pkr NUMERIC(14,2),
  variance_pkr NUMERIC(14,2),
  variance_reason TEXT,
  opened_by UUID REFERENCES users(id),
  closed_by UUID REFERENCES users(id),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (outlet_id, business_date)
);
CREATE INDEX idx_biz_days_outlet_date ON business_days(outlet_id, business_date DESC);
CREATE INDEX idx_biz_days_status ON business_days(outlet_id, status);

CREATE TABLE daily_settlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  business_day_id UUID NOT NULL REFERENCES business_days(id) ON DELETE CASCADE,
  outlet_id UUID NOT NULL,
  total_orders_count INT NOT NULL DEFAULT 0,
  total_revenue_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  cash_collected_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  card_collected_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  jazzcash_collected_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  easypaisa_collected_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  sadapay_collected_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  raast_collected_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  due_unpaid_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  third_party_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_discounts_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_voids_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_refunds_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  gst_collected_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  service_charges_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  expenses_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  bank_deposit_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  petty_cash_out_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  expected_cash_in_drawer_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  raw_breakdown JSONB NOT NULL DEFAULT '{}',
  computed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (business_day_id)
);

CREATE TABLE daily_cash_books (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  business_day_id UUID NOT NULL REFERENCES business_days(id) ON DELETE CASCADE,
  outlet_id UUID NOT NULL,
  opening_balance_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  cash_in_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  cash_out_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  closing_balance_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  computed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (business_day_id)
);

CREATE TYPE cash_entry_kind AS ENUM ('opening_float','order_payment','refund','expense','petty_cash','bank_deposit','adjustment','closing_count');

CREATE TABLE cash_book_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  business_day_id UUID NOT NULL REFERENCES business_days(id) ON DELETE CASCADE,
  outlet_id UUID NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  kind cash_entry_kind NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('in','out')),
  amount_pkr NUMERIC(14,2) NOT NULL CHECK (amount_pkr >= 0),
  reference_type TEXT,                           -- 'order','expense','refund'...
  reference_id UUID,
  description TEXT,
  recorded_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_cash_entries_day ON cash_book_entries(business_day_id, occurred_at);
```

## 2.4 Ownership Structure Domain

All three architectures supported at launch (per decision). Architecture chosen at client provisioning, stored on `clients.ownership_arch`.

```sql
-- Architecture A: Single Owner
CREATE TABLE owners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  cnic TEXT,
  ownership_pct NUMERIC(5,2) NOT NULL DEFAULT 100.00,
  is_primary BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_owners_tenant ON owners(tenant_id);

-- Architecture B: Partnership
CREATE TABLE business_partnerships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  formation_date DATE,
  agreement_document_url TEXT,
  profit_distribution_method TEXT NOT NULL CHECK (profit_distribution_method IN ('equal','by_share','custom_formula')),
  custom_formula JSONB,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE partners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  partnership_id UUID NOT NULL REFERENCES business_partnerships(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  partner_name TEXT NOT NULL,
  cnic TEXT,
  share_pct NUMERIC(5,2) NOT NULL CHECK (share_pct > 0 AND share_pct <= 100),
  joined_at DATE NOT NULL,
  exited_at DATE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_partners_partnership ON partners(partnership_id, is_active);
-- Constraint: SUM(share_pct) WHERE is_active = 100 enforced at app layer + nightly job.

CREATE TABLE partner_profit_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  partnership_id UUID NOT NULL REFERENCES business_partnerships(id) ON DELETE CASCADE,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  total_revenue_pkr NUMERIC(14,2) NOT NULL,
  total_expenses_pkr NUMERIC(14,2) NOT NULL,
  net_profit_pkr NUMERIC(14,2) NOT NULL,
  per_partner_breakdown JSONB NOT NULL,           -- [{partner_id, share_pct, amount}]
  is_finalized BOOLEAN NOT NULL DEFAULT false,
  finalized_by UUID REFERENCES users(id),
  finalized_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Architecture C: Franchise
CREATE TABLE brand_hq (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  brand_id UUID NOT NULL REFERENCES brands(id) ON DELETE RESTRICT,
  hq_name TEXT NOT NULL,
  hq_owner_user_id UUID NOT NULL REFERENCES users(id),
  default_royalty_pct NUMERIC(5,2) NOT NULL DEFAULT 0,
  default_marketing_fee_pct NUMERIC(5,2) NOT NULL DEFAULT 0,
  menu_push_strategy TEXT NOT NULL DEFAULT 'manual' CHECK (menu_push_strategy IN ('manual','auto_on_publish','scheduled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (brand_id)
);

CREATE TABLE franchise_owners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  brand_hq_id UUID NOT NULL REFERENCES brand_hq(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  franchisee_name TEXT NOT NULL,
  cnic TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE franchise_agreements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  franchise_owner_id UUID NOT NULL REFERENCES franchise_owners(id) ON DELETE RESTRICT,
  outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE RESTRICT,
  agreement_number TEXT NOT NULL,
  signed_date DATE NOT NULL,
  effective_from DATE NOT NULL,
  effective_to DATE,
  royalty_pct NUMERIC(5,2) NOT NULL,
  marketing_fee_pct NUMERIC(5,2) NOT NULL DEFAULT 0,
  fixed_monthly_fee_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  agreement_document_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  terminated_at TIMESTAMPTZ,
  termination_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (outlet_id) WHERE is_active
);

CREATE TABLE franchise_royalty_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  franchise_agreement_id UUID NOT NULL REFERENCES franchise_agreements(id) ON DELETE RESTRICT,
  outlet_id UUID NOT NULL,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  gross_revenue_pkr NUMERIC(14,2) NOT NULL,
  royalty_pkr NUMERIC(14,2) NOT NULL,
  marketing_fee_pkr NUMERIC(14,2) NOT NULL,
  fixed_fee_pkr NUMERIC(14,2) NOT NULL,
  total_due_pkr NUMERIC(14,2) NOT NULL,
  paid_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('draft','issued','partial','paid','overdue','disputed')),
  due_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_royalty_inv_agreement ON franchise_royalty_invoices(franchise_agreement_id, period_start);

-- Controls what HQ can see across franchisee outlets
CREATE TABLE hq_visibility_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  brand_hq_id UUID NOT NULL REFERENCES brand_hq(id) ON DELETE CASCADE,
  resource_type TEXT NOT NULL,                   -- 'orders','revenue','inventory','staff','reports'
  visibility_level TEXT NOT NULL CHECK (visibility_level IN ('none','aggregate_only','full')),
  applies_to_outlet_id UUID REFERENCES outlets(id),  -- NULL = all franchisee outlets
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

*(Forward references to `users`, `outlets`, etc. are resolved by Drizzle migration ordering; in raw SQL the migration script defines tables in dependency order.)*

---

# PART 3 — MULTI-TENANCY ARCHITECTURE

## 3.1 Row-Level Security Implementation

### Pattern

Every tenant-scoped query runs inside a transaction that begins with:

```sql
SET LOCAL app.current_tenant_id = '<uuid>';
SET LOCAL app.current_user_id   = '<uuid>';
SET LOCAL app.current_role      = '<role_name>';
SET LOCAL app.is_superadmin     = 'false';
```

The Drizzle wrapper in `@pos/db` exposes `withTenant(tenantId, userId, role, async tx => {...})` and **refuses** to run any tenant-scoped query without these settings (enforced by a guard middleware that checks `current_setting('app.current_tenant_id', true)` is non-NULL before each query).

### Roles in PostgreSQL

```sql
CREATE ROLE pos_app LOGIN PASSWORD '<rotated>';   -- the API connects as this
CREATE ROLE pos_superadmin LOGIN PASSWORD '<rotated>'; -- superadmin-api connects as this
CREATE ROLE pos_migrate LOGIN PASSWORD '<rotated>';  -- migrations only
CREATE ROLE pos_readonly LOGIN PASSWORD '<rotated>'; -- replica reports

GRANT USAGE ON SCHEMA public TO pos_app, pos_superadmin, pos_readonly;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO pos_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO pos_superadmin;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO pos_readonly;

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO pos_app, pos_superadmin;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO pos_readonly;
```

`pos_app` is **not** a superuser and **cannot** bypass RLS. `pos_superadmin` has `BYPASSRLS` only on a controlled list of tables (audit logs read, client management).

### Generic policy template (applied to every tenant-scoped table)

```sql
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders FORCE ROW LEVEL SECURITY;  -- applies even to table owner

CREATE POLICY tenant_isolation_select ON orders
  FOR SELECT TO pos_app
  USING (tenant_id = current_setting('app.current_tenant_id')::uuid);

CREATE POLICY tenant_isolation_insert ON orders
  FOR INSERT TO pos_app
  WITH CHECK (tenant_id = current_setting('app.current_tenant_id')::uuid);

CREATE POLICY tenant_isolation_update ON orders
  FOR UPDATE TO pos_app
  USING (tenant_id = current_setting('app.current_tenant_id')::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant_id')::uuid);

CREATE POLICY tenant_isolation_delete ON orders
  FOR DELETE TO pos_app
  USING (tenant_id = current_setting('app.current_tenant_id')::uuid);

CREATE POLICY superadmin_full_access ON orders
  FOR ALL TO pos_superadmin
  USING (true) WITH CHECK (true);
```

Generated programmatically by a Drizzle Kit hook that scans tables with a `tenant_id` column and emits the policies into the migration. **Coverage check**: a CI test queries `pg_policies` and fails the build if any table with `tenant_id` lacks all 5 policies.

### Audit log specifics (immutable)

```sql
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs FORCE ROW LEVEL SECURITY;

CREATE POLICY audit_select ON audit_logs FOR SELECT TO pos_app
  USING (tenant_id = current_setting('app.current_tenant_id')::uuid);
CREATE POLICY audit_insert ON audit_logs FOR INSERT TO pos_app
  WITH CHECK (tenant_id = current_setting('app.current_tenant_id')::uuid);
-- NO update/delete policies = denied by default once RLS is enabled.

REVOKE UPDATE, DELETE ON audit_logs FROM pos_app, pos_superadmin;
```

### Per-outlet scoping (defense in depth)

For staff roles bound to one outlet (cashier, kitchen, waiter), a second policy adds:

```sql
CREATE POLICY outlet_scope ON orders
  FOR ALL TO pos_app
  USING (
    tenant_id = current_setting('app.current_tenant_id')::uuid
    AND (
      current_setting('app.current_outlet_scope', true) = 'all'
      OR outlet_id::text = ANY(string_to_array(current_setting('app.current_outlet_scope', true), ','))
    )
  );
```

Owners and managers with multi-outlet visibility set `app.current_outlet_scope = 'all'`. Outlet-bound users get a comma-separated UUID list set at session start.

### Connection-time guard

The Fastify auth middleware does, in order:
1. Verify JWT.
2. Resolve `tenant_id`, `user_id`, role, outlet scope.
3. `BEGIN`; `SET LOCAL ...`; run handler; `COMMIT`/`ROLLBACK`.
4. Reject the request with HTTP 500 if `current_tenant_id` is unset before any data query.

## 3.2 Tenant Provisioning Flow

Step-by-step (all atomic in one transaction except where noted):

1. **Superadmin opens "New Client" wizard** in `superadmin-web`.
2. Wizard collects: legal name, contact, NTN/STRN, ownership architecture, subscription plan, custom pricing override, branch count, province, default tax authority.
3. `POST /api/superadmin/v1/clients` is called. Server transaction:
   - Insert into `clients` with status `onboarding`.
   - Insert into `client_settings` with plan defaults.
   - Insert default `feature_flags` overrides ONLY where they differ from plan default.
   - Seed default `permissions` and `role_permission_sets` for the chosen architecture (Part 4.2).
   - Insert default `tax_authorities` rows (FBR + relevant provincial).
   - Insert default `receipt_templates` (one per language).
   - Insert one `brands` row matching the legal name.
   - Insert one `outlets` row (placeholder for primary outlet).
   - Generate one `license_keys` row for the primary outlet's first device.
   - Insert architecture-specific row: `owners` for A; `business_partnerships` + N `partners` for B; `brand_hq` for C.
   - Create the first `users` row (the client's owner) with a temporary password.
   - Create a `platform_audit_logs` entry: `superadmin_created_client`.
4. Outside the transaction:
   - Send an onboarding email with the temporary password and license-key download link.
   - Send the license key as a separate email to the device installer.
   - Schedule a 14-day trial-end reminder via BullMQ.
5. Client logs in → forced password change → status flipped to `active` after first successful login.

### Feature-flag defaults by architecture

| Feature | Arch A default | Arch B default | Arch C default |
|---|---|---|---|
| `partner_profit_reports` | OFF | ON | OFF |
| `franchise_royalty` | OFF | OFF | ON |
| `hq_menu_push` | OFF | OFF | ON |
| `multi_outlet_consolidated_reports` | ON | ON | ON |
| All money/order/inventory modules | ON | ON | ON |
| All 45+ reports | ON | ON | ON |
| `fbr_compliance` | OFF (toggle) | OFF (toggle) | OFF (toggle) |
| `pra_compliance` | OFF (toggle) | OFF (toggle) | OFF (toggle) |
| `loyalty_program` | OFF | OFF | OFF |
| `reviews` | OFF | OFF | OFF |
| `foodpanda` / `careem` / `cheetay` | OFF | OFF | OFF |
| `whatsapp_notifications` | OFF | OFF | OFF |

### Demo/training tenants

A reserved `clients` row with `display_name = 'TRAINING DEMO'` and `is_demo = true` (column added on `clients`). All staff training sessions create `training_sessions` rows pointing to this tenant. Demo tenant is reset nightly via a worker job that truncates orders/payments/inventory_movements but preserves menu and users.

## 3.3 Tenant Data Isolation Testing

Automated test suite (`packages/db/tests/rls.test.ts`):

1. **Setup**: create two tenants T1, T2 with one user each, one order each.
2. **Test matrix** (run for every tenant-scoped table):
   - Connect as `pos_app`, set `app.current_tenant_id = T1.id` → SELECT must return only T1 rows.
   - Connect as `pos_app`, set `app.current_tenant_id = T1.id` → INSERT with `tenant_id = T2.id` must fail with `new row violates row-level security policy`.
   - Connect as `pos_app`, set `app.current_tenant_id = T1.id` → UPDATE T2 rows must affect 0 rows.
   - Connect as `pos_app`, set `app.current_tenant_id = T1.id` → DELETE on T2 rows must affect 0 rows.
   - Connect as `pos_app` with no setting → any query must fail.
3. **Coverage assertion**: discover all tables with a `tenant_id` column from `information_schema`, ensure each appears in the test matrix.
4. **Audit log immutability test**: attempt UPDATE/DELETE on `audit_logs` as `pos_app` and `pos_superadmin` → must fail.
5. **Outlet scope test**: cashier role with single-outlet scope cannot read other outlets of the same tenant.

Penetration scenarios (manual + included in security suite, Part 18):
- JWT tampering: change `tenant_id` claim → middleware re-derives from server-side session, ignores claim.
- SQL injection through tenant_id parameter: parameterized queries only, attempt fails at parse.
- Connection pool leak: prior request leaves `app.current_tenant_id` set → next request sees stale tenant. Mitigation: `SET LOCAL` is transaction-scoped; we wrap every request in a transaction; pgbouncer transaction mode resets settings between transactions; CI test fires 1000 interleaved requests across two tenants and asserts 0 cross-reads.
- Direct DB access: `pos_app` cannot connect from any IP except API server (pg_hba.conf restricted).

---

# PART 4 — AUTHENTICATION & AUTHORIZATION

Three completely separate auth contexts. They share NO secrets, NO tokens, NO sessions. A compromised cashier PIN cannot affect the super admin plane, and vice versa.

## 4.1 Auth Context 1 — Super Admin (your company staff)

**Service**: `apps/superadmin-api` on its own subdomain (`admin.posplatform.pk`), separate Fastify instance, separate JWT secret (`JWT_SUPERADMIN_SECRET`), behind IP whitelist enforced at Caddy + application layer.

**Login flow**:
1. `POST /api/superadmin/v1/auth/login` with email + password.
2. Server checks `superadmin_users.email`, verifies bcrypt (cost 12) hash with `timingSafeEqual`.
3. Increment `failed_login_count` on failure; if ≥5 within 15 min, set `locked_until = now() + 1h` and email all owner-role superadmins.
4. Verify request IP ∈ `ip_whitelist` (CIDR match). Reject otherwise with 403 and audit log.
5. If `totp_enabled`, return `{ requires_totp: true, challenge_id }`. Client posts to `/auth/totp/verify` with the 6-digit code; server verifies via `speakeasy.totp.verify` with 1-step window.
6. On success: issue access token (15 min, RS256) and refresh token (8h, rotated, stored as hashed `jti` in Redis with TTL).
7. Every successful login inserts `platform_audit_logs` with action `superadmin_login`.

**Token claims** (access):
```json
{
  "iss": "superadmin-api",
  "aud": "superadmin-web",
  "sub": "<superadmin_user_id>",
  "role": "owner|support|billing|readonly",
  "jti": "<uuid>",
  "iat": ..., "exp": ...
}
```

**Logout**: blocklist the `jti` in Redis until natural expiry. Refresh tokens revoked on use of any token issued before logout.

## 4.2 Auth Context 2 — Web Dashboard (Owners, Managers, HQ users)

**Service**: `apps/api` on `api.posplatform.pk`. Separate JWT secret pair (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`).

**Methods**:
- **Phone OTP**: primary for owners (Pakistan-friendly, no email reliance). 6-digit code sent via SMS, valid 5 min, max 3 attempts, rate-limited to 1 per 60s per phone.
- **Email + password**: optional alternative. bcrypt cost 12.
- **2FA**: optional for owners; super admin can mark `two_fa_required = true` per client to force it for all owner-role users.

**Tokens**:
- Algorithm: **RS256** (asymmetric). Justified: dashboard, API, and worker all need to verify tokens; only the issuer (api) needs the private key. Public key distributed to verifiers via JWKS endpoint `/.well-known/jwks.json`. Avoids leaking a shared HMAC secret across services.
- Access token: 24h expiry (per the prompt; we keep it conservative). Stored in memory in the SPA, never in localStorage.
- Refresh token: 30-day rotation, **stored in httpOnly + Secure + SameSite=Strict cookie** scoped to `api.posplatform.pk`. Rotated on every refresh; old `jti` blocklisted.
- Device fingerprint: `userAgent + Accept-Language + screen size` hashed; new fingerprint triggers a "new device" email + WhatsApp.

**Token claims**:
```json
{
  "iss": "api",
  "aud": "web",
  "sub": "<user_id>",
  "tenant_id": "<uuid>",
  "role_keys": ["owner"],
  "outlet_scope": "all" | ["<uuid>","<uuid>"],
  "shift_session_id": null,
  "jti": "<uuid>",
  "iat": ..., "exp": ...
}
```

## 4.3 Auth Context 3 — POS App (Cashiers, Waiters, Kitchen)

This is speed-critical. Target: PIN-keypress-to-operational under **2 seconds**.

**Pre-auth (one-time per device, at install)**:
1. Installer enters license key.
2. App computes device fingerprint = `SHA256(MAC || CPU_ID || DISK_SERIAL)`.
3. `POST /api/auth/v1/devices/activate` with `{ license_key, fingerprint, device_label, os_info }`.
4. Server verifies HMAC signature on the license key, checks `license_keys.status = 'issued'`, atomically: insert into `devices`, update `license_keys.status = 'activated'`, set `activated_device_id`.
5. Server returns a **device certificate** (X.509-style ECDSA P-256 keypair): public key stored in `devices.device_pubkey`, private key sent once (TLS) and stored in OS keychain on the device (Windows: DPAPI; macOS: Keychain).
6. Every subsequent request from the device signs a nonce with the device key; server rejects unsigned requests at `/api/v1/sync/*` and `/api/v1/orders` from POS context.

**User login on a registered device**:
1. App boots offline-capable; loads cached user roster (photo + display name) from local SQLite.
2. Cashier taps photo → enters 4–6 digit PIN.
3. Local check: bcrypt-verify against `users_local.pin_hash`. **Lockout** after 5 failures: `pin_locked_until = now() + 15 min`, sync flag set so cloud locks too.
4. Local check: `user_login_restrictions` for this user/role/day-of-week:
   - Convert `now()` to PKT using `Asia/Karachi` rule (handled by `date-fns-tz`).
   - Reject if outside allowed window unless an active `manager_override_token` exists.
5. On success:
   - Open a `user_shift_sessions` row locally; sync flag set.
   - Issue a **POS-scoped JWT** (HS256, secret = device key derivative): 12h expiry, claims `{ user_id, tenant_id, outlet_id, role_keys, shift_session_id, device_id }`.
   - All POS API calls carry both: device signature header (`X-Device-Sig`) and POS JWT (`Authorization`).
6. **Inactivity timeout**: 15 min no input → lock screen; PIN re-entry (no full re-auth) returns to operational.
7. **Shift end**: closing the shift inserts `shift_session.ended_at`; subsequent requests with the old JWT are rejected.

## 4.4 RBAC Engine

### Permission storage

```sql
CREATE TABLE permissions (
  key TEXT PRIMARY KEY,                          -- 'order:create','order:void','menu:edit','reports:view:sales'
  display_name TEXT NOT NULL,
  description TEXT,
  module TEXT NOT NULL,
  is_sensitive BOOLEAN NOT NULL DEFAULT false    -- triggers audit log on use
);

CREATE TABLE role_permission_sets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  role_key TEXT NOT NULL,                        -- 'owner','manager','cashier','waiter','kitchen','store','dispatcher','rider','partner','franchisee_owner','hq_admin'
  display_name TEXT NOT NULL,
  is_system BOOLEAN NOT NULL DEFAULT false,      -- true = generated by provisioning, can't be deleted
  is_enabled BOOLEAN NOT NULL DEFAULT true,      -- per user decision: roles toggleable per architecture
  permission_keys TEXT[] NOT NULL,
  applies_to_arch ownership_arch[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, role_key)
);

CREATE TABLE user_permission_overrides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  permission_key TEXT NOT NULL REFERENCES permissions(key),
  effect TEXT NOT NULL CHECK (effect IN ('grant','revoke')),
  granted_by UUID REFERENCES users(id),
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, permission_key)
);
```

### Evaluation (`@pos/auth/can.ts`)

```ts
export function can(user: AuthUser, permission: PermissionKey, resource?: { outlet_id?: string }): boolean {
  // 1. Revoke override wins
  const override = user.overrides.find(o => o.permission_key === permission);
  if (override?.effect === 'revoke') return false;
  if (override?.effect === 'grant') return inOutletScope(user, resource);

  // 2. Role permission set
  const inRole = user.role_keys.some(r => user.role_permissions[r]?.includes(permission));
  if (!inRole) return false;

  // 3. Outlet scope
  return inOutletScope(user, resource);
}
```

Fastify decorator `request.requirePermission('order:void', { outlet_id })` throws `403 PermissionDenied` with audit log.

### Default role × permission matrix (excerpt; full matrix in `packages/auth/seeds/role-defaults.ts`)

| Permission | Owner | Manager | Cashier | Waiter | Kitchen | Store | Dispatcher | Rider | Partner | HQ Admin | Franchisee |
|---|---|---|---|---|---|---|---|---|---|---|---|
| order:create | ✓ | ✓ | ✓ | ✓ | | | | | | | |
| order:void | ✓ | ✓ | * | | | | | | | | |
| order:refund | ✓ | ✓ | * | | | | | | | | |
| menu:edit | ✓ | ✓ | | | | | | | | ✓ | ✓ (own outlets) |
| menu:push_to_branches | | | | | | | | | | ✓ | |
| inventory:adjust | ✓ | ✓ | | | | ✓ | | | | | ✓ |
| reports:view:sales | ✓ | ✓ | | | | | | | ✓ (partnership) | ✓ (all outlets) | ✓ (own) |
| reports:view:financial | ✓ | ✓ | | | | | | | ✓ | ✓ | ✓ |
| user:create | ✓ | * | | | | | | | | | * |
| user:block | ✓ | * | | | | | | | | | * |
| settings:feature_flags | | | | | | | | | | | |
| superadmin:* | | | | | | | | | | | | (only superadmin role does this) |

`*` = with manager PIN override.

### PIN Override pattern

For any permission marked `requires_pin_override` (e.g., `order:void` for cashier), the POS UI shows a manager-PIN modal. Server endpoint:

```
POST /api/v1/pin-override
body: { permission_key, target_resource: { type, id }, reason, manager_pin }
→ 200 { override_token, expires_at }   // 5-min single-use token
```

The override token is then attached as `X-PIN-Override: <token>` to the next request. Server verifies the token, executes, and inserts `pin_override_logs`:

```sql
CREATE TABLE pin_override_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  requested_by_user_id UUID NOT NULL,
  approved_by_user_id UUID NOT NULL,
  permission_key TEXT NOT NULL,
  resource_type TEXT,
  resource_id TEXT,
  reason TEXT,
  override_token_jti UUID NOT NULL UNIQUE,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  used_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL
);
```

## 4.5 Shift-Hour Login Enforcement (PKT-bound)

```sql
CREATE TABLE user_login_restrictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  allowed_from_pkt TIME NOT NULL,
  allowed_to_pkt TIME NOT NULL,
  crosses_midnight BOOLEAN NOT NULL DEFAULT false,
  effective_from DATE,
  effective_to DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_login_restrict_user ON user_login_restrictions(user_id, day_of_week);
```

**Server-side enforcement** (the device clock cannot be trusted, per user decision):
1. Every POS login API call carries the device-claimed time in `X-Device-Time` header for diagnostics only.
2. Server computes PKT now from server clock (`now() AT TIME ZONE 'Asia/Karachi'`) and validates against `user_login_restrictions`.
3. Server clock sanity: NTP-synced via systemd-timesyncd; alert if drift > 1s.
4. Reject with `403 OUTSIDE_SHIFT_HOURS`, message localized in en/ur, with the next allowed window.

**Client-side UX**: POS shows the next allowed window. Manager override uses a separate endpoint:

```
POST /api/v1/auth/shift-override
body: { user_id, manager_pin, reason, valid_minutes: 60 }
→ emits `shift_override_logs` audit record.
```

**Manager override**: stored in `user_shift_sessions.override_until`. POS re-checks before each shift session creation.

**Instant block**: Owner clicks Block on a user → `users.is_blocked = true`, `blocked_users_log` entry, all device-side caches invalidated via WebSocket `user:blocked` event with the user_id; POS apps receive the event and immediately log out that user. Offline POS: on next sync the user_block flag arrives in delta, login is denied even if PIN is correct. Soft delete preserved: `users.deleted_at` set but row remains for audit linkage.

## 4.6 Password / PIN Reset

- Owner: phone OTP → set new password.
- Cashier: **only manager** can reset PIN through dashboard (`POST /api/v1/users/:id/reset-pin`). New PIN delivered verbally; user forced to change on next login.

---

# PART 5 — OFFLINE-FIRST ARCHITECTURE & SYNC ENGINE

This is the most critical technical section per the user's decision: **"this synceing should be the most one of the perfect things, no glitches, no duplicates, no errors, no mistakes, even after 3-4 days offline."**

## 5.1 Local Database Strategy (Electron POS)

### File

- Path: `%APPDATA%/PosPlatform/<outlet_code>/<device_id>/pos.db`
- Encryption: SQLCipher with key derived from `PBKDF2(license_key + device_fingerprint + pepper, 250000)`. Pepper compiled into the binary; rotation requires app update.
- Pragmas at open: `journal_mode=WAL`, `synchronous=NORMAL`, `temp_store=MEMORY`, `mmap_size=67108864`, `foreign_keys=ON`.
- Write-ahead log size cap 64MB; auto-checkpoint at 1000 pages.
- Backup: every 6h, app copies `pos.db` to `pos.db.bak.<timestamp>` (last 4 kept). Encrypted upload to R2 every 24h if online.

### Local schema (subset of cloud)

Local-only tables (operational, sync-relevant):
- `users_local`, `permissions_local`, `role_permission_sets_local`
- `outlets_local`, `tables_local`, `table_sections_local`
- `menu_categories_local`, `menu_items_local`, `item_variants_local`, `modifier_groups_local`, `modifiers_local`, `product_platform_prices_local`, `combo_meals_local`, `combo_items_local`, `outlet_menu_overrides_local`, `item_availability_toggles_local`
- `business_days_local`, `daily_cash_books_local`, `cash_book_entries_local`
- `orders_local`, `order_items_local`, `order_status_history_local`, `hold_orders_local`
- `payments_local`, `cash_drawer_sessions_local`, `cash_drawer_events_local`
- `kitchen_tickets_local`
- `voids_local`, `refunds_local`, `order_discounts_local`
- `customers_local` (last 90 days only)
- `audit_logs_local` (24h rolling cache)
- `user_shift_sessions_local`
- `sync_outbox` (records produced locally awaiting cloud)
- `sync_inbox` (cloud records pulled, pre-applied)
- `sync_state` (per table: last cursor, last sync time)
- `device_meta` (single row: device_id, license_key, last_heartbeat, etc.)

### Migrations

Local migrations live in `apps/pos-desktop/migrations/sqlite/0001_*.sql`. Runner runs in main process at boot, inside a transaction, using `user_version` pragma for tracking. Migrations are append-only; a downgrade is **not supported** (the app refuses to run if `user_version > app_max_version` and prompts for app update).

### Size cap & cleanup

- Hard cap 2GB. Soft cap 1GB triggers cleanup job:
  - Drop `audit_logs_local` rows older than 24h.
  - Drop `orders_local` and dependents older than 30 days **only if** all such orders have `synced_at IS NOT NULL`.
  - VACUUM after cleanup.
- Never drop unsynced rows. If size exceeds 2GB while offline, app refuses new orders and shows critical alert to manager: "Connect to internet to continue" — prevents data loss.

## 5.2 Write Path (Offline Operation)

### ID strategy: **ULID**

ULID over UUIDv4 because:
- 26-char Crockford base32, lexicographically sortable by creation time → indexes locality, easier debugging.
- 80 random bits per ULID → collision probability negligible across all devices.
- Unique per-device per-millisecond via `monotonic-factory`.

All offline-creatable rows use `id TEXT PRIMARY KEY` with a CHECK on length 26. Cloud and local share the same ID for the same record — no "local_id vs server_id" mapping needed.

### Write pattern (every offline-capable mutation)

```ts
// pseudo
db.transaction(() => {
  const id = ulid();
  const hlc = clock.tick();   // see 5.3
  insert(orders_local, { id, ..., hlc_timestamp: hlc, sync_status: 'pending', device_id });
  insert(sync_outbox, {
    id: ulid(),
    table: 'orders',
    op: 'insert',
    payload_json: serialize(record),
    hlc, created_at: now(), attempts: 0
  });
  insert(audit_logs_local, { ... });
});
// UI updates immediately from optimistic state.
```

No write blocks on network. Sync runs in a background worker thread.

### Record ownership

Each record carries `device_id` of its origin. Two devices in the same outlet **never** create the same logical record:
- Order numbers and bill numbers come from a per-outlet, per-business-day sequence held in `registers.current_bill_number`. The first registered POS is the bill-number authority; others request a block of 100 from authority over LAN socket. This avoids collision even offline as long as authority is reachable on LAN.
- Order `id` is a ULID, globally unique, no coordination needed.
- Table state (occupied/free) is reconciled via HLC last-write-wins on `tables.status`.

## 5.3 Sync Engine Architecture

### Hybrid Logical Clock (HLC)

Format: `<physical_ms>:<logical_counter>:<device_id_short>`. Implementation `@pos/sync-protocol/hlc.ts`:

```ts
export class HLC {
  private lastPhysical = 0;
  private logical = 0;
  constructor(private deviceId: string) {}
  tick(): string {
    const now = Date.now();
    if (now > this.lastPhysical) { this.lastPhysical = now; this.logical = 0; }
    else { this.logical += 1; }
    return `${this.lastPhysical}:${this.logical}:${this.deviceId.slice(0,8)}`;
  }
  observe(remote: string) {
    const [rp, rl] = remote.split(':').map(Number);
    const now = Date.now();
    const maxPhys = Math.max(this.lastPhysical, rp, now);
    if (maxPhys === this.lastPhysical && maxPhys === rp) this.logical = Math.max(this.logical, rl) + 1;
    else if (maxPhys === this.lastPhysical) this.logical += 1;
    else if (maxPhys === rp) this.logical = rl + 1;
    else this.logical = 0;
    this.lastPhysical = maxPhys;
  }
}
```

HLC chosen over Lamport: HLC gives physical time within a bound (<1s drift typical), making debugging and reports time-coherent. Pure Lamport loses wall-clock entirely.

### Background sync

- Triggered every 30s via `setInterval` plus immediate trigger on `online` event from `NetworkInformation` or `node:net` ping to API.
- Two phases per cycle: **PUSH** then **PULL**. Push first ensures local writes don't get "fixed" by stale cloud data.

### PUSH protocol

```
POST /api/v1/sync/push
Headers: Authorization (POS JWT), X-Device-Sig, X-Idempotency-Batch
Body: {
  device_id, batch_id (ULID),
  hlc_high_water: "...",
  records: [
    { table, op, id, hlc, payload, parent_id?, attempt: N }, ...   // up to 100
  ]
}
→ 200 {
  results: [
    { id, status: "accepted"|"conflict"|"rejected", server_hlc?, conflict_with?: {...}, error? },
    ...
  ],
  server_hlc_high_water: "..."
}
```

- Batches ordered by `hlc` asc; max 100 records or 1MB body.
- Each record carries an idempotency key `(device_id, table, id, hlc)` — server stores it in `sync_idempotency` (Redis, 7-day TTL); duplicate batch → same response replayed.
- Server-side per-record processing inside a transaction; on success advances `sync_sessions.last_pushed_hlc`.

### PULL protocol

```
GET /api/v1/sync/pull?since_hlc=<high_water>&device_id=<>&max=500
→ 200 {
  records: [ { table, op, id, hlc, payload }, ... ],
  next_cursor: "<hlc>",
  has_more: bool,
  server_now: "..."
}
```

- Server queries each subscribed table for rows with `hlc_timestamp > since_hlc`, ordered by `hlc`.
- Device applies in order inside a transaction, advancing local `sync_state.last_pulled_hlc` per table.
- If a pulled record conflicts with a local pending push, the conflict resolution rules below apply.

### Conflict resolution rules (deterministic, table-by-table)

| Domain | Rule | Rationale |
|---|---|---|
| `orders`, `order_items`, `payments` (created on device) | **Device wins** for inserts; updates merge per-field with HLC max | Origin device has authoritative knowledge of the transaction. |
| `menu_*`, `users`, `client_settings`, `feature_flags` | **Server wins** | Configuration is authored on server. Device caches are read-only. |
| `tables.status`, `item_availability_toggles` | **Last-write-wins** by HLC | Real-time state, cheap to overwrite. |
| `business_days.status` | **Server wins**, but if device closed it offline, server merges close info | Manager closing is global. |
| `inventory_items.current_stock` | **Sum of deltas, not value-overwrite** | Stocks are deltas; multiple devices push deductions; server applies them in HLC order. |
| `audit_logs` | **Append-only, never conflicts** | New ID each time. |

Each table has a registered `ConflictPolicy` in `@pos/sync-protocol/policies.ts`; the server router calls it per record.

### Sync session tracking

```sql
CREATE TABLE sync_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  device_id UUID NOT NULL,
  started_at TIMESTAMPTZ NOT NULL,
  ended_at TIMESTAMPTZ,
  push_records_sent INT NOT NULL DEFAULT 0,
  push_records_accepted INT NOT NULL DEFAULT 0,
  push_records_conflicted INT NOT NULL DEFAULT 0,
  push_records_rejected INT NOT NULL DEFAULT 0,
  pull_records_received INT NOT NULL DEFAULT 0,
  bytes_pushed BIGINT NOT NULL DEFAULT 0,
  bytes_pulled BIGINT NOT NULL DEFAULT 0,
  starting_hlc TEXT,
  ending_hlc TEXT,
  network_quality TEXT,                          -- 'excellent','good','poor','timeout'
  error_summary TEXT
);
CREATE INDEX idx_sync_sessions_device ON sync_sessions(device_id, started_at DESC);

CREATE TABLE conflict_logs (
  id BIGSERIAL PRIMARY KEY,
  tenant_id UUID NOT NULL,
  sync_session_id UUID NOT NULL REFERENCES sync_sessions(id) ON DELETE CASCADE,
  table_name TEXT NOT NULL,
  record_id TEXT NOT NULL,
  device_hlc TEXT NOT NULL,
  server_hlc TEXT NOT NULL,
  resolution TEXT NOT NULL CHECK (resolution IN ('device_won','server_won','merged','rejected')),
  device_payload JSONB,
  server_payload JSONB,
  resolved_payload JSONB,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_conflict_logs_table_time ON conflict_logs(tenant_id, table_name, occurred_at DESC);
```

## 5.4 Sync Conflict Scenarios (every one resolved)

1. **Duplicate order on reconnect** — idempotency key `(device_id, table='orders', id, hlc)` already present → server returns previous result. Client treats as success.
2. **Two devices toggle same table** — both push `tables.status` updates with different HLCs; server picks max-HLC value, broadcasts to both via WebSocket.
3. **Menu price changed offline** — orders carry `menu_version_id` snapshot used at order time (Part 6). On sync, server validates the snapshot exists and accepts the order at the original price. Inventory deduction uses the recipe of that menu version.
4. **Staff blocked while POS offline** — block flag arrives in next pull. POS receives it, immediately invalidates the user's active local shift session. Any orders the blocked user created before block remain valid (already authored). New attempts fail.
5. **Business day closed by manager while cashier offline** — cashier's pending orders carry HLC < close HLC, so they are accepted into the now-closed day, but flagged `late_arrival = true`. Daily settlement is recomputed; manager gets an alert and can re-finalize.
6. **FBR fails after 3 days offline** — invoice queued in `fiscal_invoice_queues` with status `queued`. Worker tries every backoff. If all 10 retries exhausted, status → `requires_manual_review`; alert to owner + superadmin.
7. **Device clock wrong** — server compares `client_now` (in push payload) to its own; if drift > 5 minutes, the record is accepted but flagged `clock_skewed = true` and stored with server's HLC; an alert is raised. Reports use `server_received_at` as the authoritative time when `clock_skewed`.
8. **Local DB corruption** — `PRAGMA integrity_check` runs at boot; on failure the app refuses operations and presents a recovery wizard: rename `pos.db` → `pos.db.broken.<ts>`, re-derive from latest `.bak`, then full pull from server. If no backup is intact and offline, app stays read-only until online; on reconnect, server pull rebuilds local state and any unsynced records are recovered from `pos.db.broken` via a manual recovery script we ship.

## 5.5 Reconnection Handling

- Network detection: dual-channel — (a) `online` event on Electron's `net.isOnline`, (b) HEAD `/health` to API every 60s. Considered online only when (a) AND (b) succeed in last 90s.
- On reconnection edge: trigger immediate sync; show progress toast "Syncing X records…" in the top bar; per-record progress in a side panel for managers.
- After sync: emit `sync:complete` LAN event; KDS and customer-display refresh.
- Manager dashboard receives a `sync:summary` push: counts of pushed, conflicted, FBR retries scheduled.

## 5.6 Branch Online/Offline Status

- Each device sends `POST /api/v1/heartbeat` every 60s with `{ device_id, app_version, pending_outbox_count, network_type }`. Lightweight, no auth body, signed with device key.
- Server upserts `device_heartbeats` and updates `branch_online_status`.
- A cron job (`branch-offline-detect`, every 60s) sets `branch_online_status.is_online = false` where `last_heartbeat_at < now() - 5 min`. Triggers `branch:offline` WebSocket event to owner dashboard and `notifications` insert.
- After 10 min offline: alert to superadmin via `notifications` + email.
- Owner can also click "Check now" → `POST /api/v1/outlets/:id/heartbeat-check` → server forces a fresh probe by emitting a WebSocket message to all devices in the outlet; devices reply within 2s; result returned.

## 5.7 Data Integrity Guarantees

- WAL mode + `synchronous=NORMAL` survives OS crashes; manual `PRAGMA wal_checkpoint(TRUNCATE)` after each sync push.
- Every sync batch carries a SHA-256 of the canonical payload; server recomputes; mismatch → reject batch with `400 BATCH_CHECKSUM_MISMATCH`.
- Every server-applied record stores `sync_origin_device_id`, `received_at`, original `hlc`. Forensic trail intact.
- Manual export fallback: a CLI shipped with the app (`pos-export.exe`) reads the raw SQLite file (with license key prompt for SQLCipher) and emits a CSV bundle for last-resort recovery. Document this in the runbook.

---

# PART 6 — API DESIGN (COMPLETE)

## 6.0 Conventions

- Base URLs:
  - Tenant API: `https://api.posplatform.pk/api/v1/`
  - Super admin API: `https://admin.posplatform.pk/api/superadmin/v1/`
  - Auth API: `https://api.posplatform.pk/api/auth/v1/`
- All requests TLS 1.3. HTTP → HTTPS 301.
- Headers required on every authenticated request:
  - `Authorization: Bearer <jwt>`
  - `X-Request-Id: <uuid>` (echoed back; logged on both sides)
  - `Accept-Language: en|ur`
  - POS-only: `X-Device-Sig`, `X-Device-Id`, `X-Idempotency-Key`
- Standard error envelope:
  ```json
  { "error": { "code": "OUTSIDE_SHIFT_HOURS", "message": "...", "details": {...}, "request_id": "..." } }
  ```
- Rate limits (per IP, per user, per tenant): defaults `100/min` for reads, `30/min` for writes, `5/min` for auth. Documented in OpenAPI spec per endpoint.
- Caching: `Cache-Control: private, no-store` on all authenticated responses unless explicitly whitelisted.
- Pagination: cursor-based, `?cursor=<opaque>&limit=50` (max 200). Response carries `next_cursor`.
- Idempotency: `X-Idempotency-Key` honored on POST/PUT for 24h; same key returns cached response.
- All schemas defined as Zod in `packages/validators/src/<domain>/<endpoint>.ts`; OpenAPI generated.

## 6.1 Super Admin API

```
POST   /api/superadmin/v1/auth/login
POST   /api/superadmin/v1/auth/totp/verify
POST   /api/superadmin/v1/auth/refresh
POST   /api/superadmin/v1/auth/logout

GET    /api/superadmin/v1/clients
POST   /api/superadmin/v1/clients                    -- provision new tenant (Part 3.2)
GET    /api/superadmin/v1/clients/:id
PATCH  /api/superadmin/v1/clients/:id                -- pricing, plan, branch caps, status
POST   /api/superadmin/v1/clients/:id/suspend
POST   /api/superadmin/v1/clients/:id/restore
POST   /api/superadmin/v1/clients/:id/cancel
GET    /api/superadmin/v1/clients/:id/usage          -- branch count, devices, MAU, storage

GET    /api/superadmin/v1/clients/:id/feature-flags
PUT    /api/superadmin/v1/clients/:id/feature-flags  -- bulk override
PATCH  /api/superadmin/v1/clients/:id/feature-flags/:key

GET    /api/superadmin/v1/subscription-plans
POST   /api/superadmin/v1/subscription-plans
PATCH  /api/superadmin/v1/subscription-plans/:id

POST   /api/superadmin/v1/clients/:id/license-keys   -- generate
GET    /api/superadmin/v1/clients/:id/license-keys
POST   /api/superadmin/v1/license-keys/:id/revoke

GET    /api/superadmin/v1/branch-status              -- fleet view, all clients
GET    /api/superadmin/v1/branch-status/:client_id
POST   /api/superadmin/v1/outlets/:id/force-heartbeat -- on-demand check

GET    /api/superadmin/v1/audit-logs                 -- filters: client_id, module, date range, actor
GET    /api/superadmin/v1/audit-logs/export.csv

GET    /api/superadmin/v1/invoices
POST   /api/superadmin/v1/invoices/:id/mark-paid
GET    /api/superadmin/v1/invoices/aging-report

GET    /api/superadmin/v1/support-tickets
POST   /api/superadmin/v1/support-tickets/:id/messages
PATCH  /api/superadmin/v1/support-tickets/:id        -- status, assignee, priority

GET    /api/superadmin/v1/clients/:id/theme
PUT    /api/superadmin/v1/clients/:id/theme          -- colors, dark/light defaults

GET    /api/superadmin/v1/app-versions
POST   /api/superadmin/v1/app-versions               -- upload new build
POST   /api/superadmin/v1/app-versions/:id/yank
PATCH  /api/superadmin/v1/app-versions/:id           -- mark minimum_required

GET    /api/superadmin/v1/metrics/platform           -- MRR, churn, active clients
```

## 6.2 Auth API

```
# Web dashboard
POST   /api/auth/v1/login                            -- email+password OR phone+otp_code
POST   /api/auth/v1/login/request-otp                -- send OTP to phone
POST   /api/auth/v1/login/verify-otp
POST   /api/auth/v1/refresh
POST   /api/auth/v1/logout
POST   /api/auth/v1/2fa/enable
POST   /api/auth/v1/2fa/verify
POST   /api/auth/v1/2fa/disable
POST   /api/auth/v1/password/reset/request
POST   /api/auth/v1/password/reset/confirm

# Tenant onboarding (used by superadmin -> client owner first login)
POST   /api/auth/v1/onboarding/accept                -- token-based, sets initial password

# POS device
POST   /api/auth/v1/devices/activate                 -- license_key + fingerprint
POST   /api/auth/v1/devices/heartbeat
POST   /api/auth/v1/devices/deactivate

# POS user
POST   /api/auth/v1/pos/login                        -- pin
POST   /api/auth/v1/pos/logout
POST   /api/auth/v1/pos/lock
POST   /api/auth/v1/pos/unlock
GET    /api/auth/v1/pos/users                        -- roster cached on device
POST   /api/auth/v1/shift-override                   -- manager pin to bypass shift hours
POST   /api/auth/v1/pin-override                     -- manager pin for sensitive op
```

## 6.3 Tenant Configuration API

```
GET    /api/v1/me                                    -- current user profile + permissions
GET    /api/v1/clients/me                            -- current tenant info
PATCH  /api/v1/clients/me/settings

GET    /api/v1/brands
POST   /api/v1/brands
PATCH  /api/v1/brands/:id
DELETE /api/v1/brands/:id
GET    /api/v1/brands/:id/settings
PUT    /api/v1/brands/:id/settings

GET    /api/v1/outlets
POST   /api/v1/outlets
PATCH  /api/v1/outlets/:id
DELETE /api/v1/outlets/:id                          -- soft delete; status=closed
GET    /api/v1/outlets/:id/operating-hours
PUT    /api/v1/outlets/:id/operating-hours          -- bulk replace
GET    /api/v1/outlets/:id/tax-profiles
POST   /api/v1/outlets/:id/tax-profiles
PATCH  /api/v1/outlets/:id/tax-profiles/:profile_id

GET    /api/v1/registers
POST   /api/v1/registers
PATCH  /api/v1/registers/:id

GET    /api/v1/feature-flags                        -- effective for this tenant

# Floor plan
GET    /api/v1/outlets/:id/floor-plan
PUT    /api/v1/outlets/:id/floor-plan
GET    /api/v1/outlets/:id/sections
POST   /api/v1/outlets/:id/sections
PATCH  /api/v1/sections/:id
GET    /api/v1/outlets/:id/tables
POST   /api/v1/outlets/:id/tables
PATCH  /api/v1/tables/:id
DELETE /api/v1/tables/:id
POST   /api/v1/tables/:id/transfer                  -- to another table/section
POST   /api/v1/tables/merge
POST   /api/v1/tables/:id/reservations
GET    /api/v1/tables/:id/reservations
```

## 6.4 Menu API `[FEATURE FLAG: menu]` (always on)

```
GET    /api/v1/menu/departments
POST   /api/v1/menu/departments
PATCH  /api/v1/menu/departments/:id

GET    /api/v1/menu/categories
POST   /api/v1/menu/categories
PATCH  /api/v1/menu/categories/:id
DELETE /api/v1/menu/categories/:id
PATCH  /api/v1/menu/categories/reorder

GET    /api/v1/menu/items?category_id=&active=&search=
POST   /api/v1/menu/items
PATCH  /api/v1/menu/items/:id
DELETE /api/v1/menu/items/:id
POST   /api/v1/menu/items/bulk-price-update

GET    /api/v1/menu/items/:id/variants
POST   /api/v1/menu/items/:id/variants
PATCH  /api/v1/menu/variants/:id

GET    /api/v1/menu/items/:id/platform-prices
PUT    /api/v1/menu/items/:id/platform-prices       -- restaurant/foodpanda/cheetay/careem/own_app

GET    /api/v1/menu/modifier-groups
POST   /api/v1/menu/modifier-groups
GET    /api/v1/menu/modifiers
POST   /api/v1/menu/modifiers

GET    /api/v1/menu/combos
POST   /api/v1/menu/combos
PATCH  /api/v1/menu/combos/:id

GET    /api/v1/outlets/:id/menu-overrides           -- per-outlet pricing/availability
PUT    /api/v1/outlets/:id/menu-overrides

POST   /api/v1/menu/items/:id/availability-toggle   -- 86 an item; broadcasts WS event
GET    /api/v1/outlets/:id/availability             -- current 86 list

GET    /api/v1/menu/pricing-schedules               -- happy hour, Ramadan, etc
POST   /api/v1/menu/pricing-schedules

GET    /api/v1/menu/versions                        -- snapshots
POST   /api/v1/menu/versions                        -- create snapshot
GET    /api/v1/menu/versions/:id
POST   /api/v1/menu/versions/:id/publish
POST   /api/v1/menu/versions/:id/push-to-branches   -- arch C HQ → franchisee outlets
```

## 6.5 Order API

```
GET    /api/v1/orders?outlet_id=&status=&type=&since=&cursor=
POST   /api/v1/orders                                -- types: dine_in|takeaway|delivery|advance|catering|hold|return
GET    /api/v1/orders/:id
PATCH  /api/v1/orders/:id                            -- add/remove items while open
DELETE /api/v1/orders/:id                            -- void (requires permission/PIN override)

POST   /api/v1/orders/:id/items
PATCH  /api/v1/orders/:id/items/:item_id
DELETE /api/v1/orders/:id/items/:item_id             -- remove (logged in audit if order had been printed to kitchen)

POST   /api/v1/orders/:id/hold
POST   /api/v1/orders/:id/release

POST   /api/v1/orders/:id/discount
DELETE /api/v1/orders/:id/discount
POST   /api/v1/orders/:id/promo-code
DELETE /api/v1/orders/:id/promo-code

POST   /api/v1/orders/:id/payments
POST   /api/v1/orders/:id/split-bill

POST   /api/v1/orders/:id/transfer-table
POST   /api/v1/orders/:id/change-waiter
POST   /api/v1/orders/:id/print-receipt
POST   /api/v1/orders/:id/print-kitchen-ticket

GET    /api/v1/orders/:id/status-history
GET    /api/v1/orders/:id/audit-trail

POST   /api/v1/orders/:id/return                     -- creates a sale_return
GET    /api/v1/sale-returns

# Bill inquiry
GET    /api/v1/bills/search?bill_number=&plt=&phone=&date=
```

## 6.6 Kitchen API `[FEATURE FLAG: kitchen]`

```
GET    /api/v1/kitchen/stations
POST   /api/v1/kitchen/stations
PATCH  /api/v1/kitchen/stations/:id

GET    /api/v1/kitchen/devices                       -- KDS
POST   /api/v1/kitchen/devices/register
PATCH  /api/v1/kitchen/devices/:id

GET    /api/v1/kitchen/printers
POST   /api/v1/kitchen/printers
PATCH  /api/v1/kitchen/printers/:id

GET    /api/v1/kitchen/tickets?station_id=&status=
PATCH  /api/v1/kitchen/tickets/:id/status            -- in_progress|ready|bumped
POST   /api/v1/kitchen/tickets/:id/recall
POST   /api/v1/kitchen/tickets/:id/items/:item_id/done

PUT    /api/v1/kitchen/routing-rules                 -- which item -> which station/printer

GET    /api/v1/kitchen/metrics                       -- avg prep time, on-time rate
```

## 6.7 Payment API

```
GET    /api/v1/payments?order_id=&method=&since=
POST   /api/v1/payments                              -- single payment
PATCH  /api/v1/payments/:id                          -- only voids; method change is delete+recreate
DELETE /api/v1/payments/:id                          -- void payment (audit)

POST   /api/v1/payments/jazzcash/initiate    [FEATURE FLAG: jazzcash]
POST   /api/v1/payments/jazzcash/verify
POST   /api/v1/payments/easypaisa/initiate   [FEATURE FLAG: easypaisa]
POST   /api/v1/payments/easypaisa/verify
POST   /api/v1/payments/sadapay/initiate     [FEATURE FLAG: sadapay]
POST   /api/v1/payments/raast/initiate       [FEATURE FLAG: raast]
POST   /api/v1/webhooks/jazzcash
POST   /api/v1/webhooks/easypaisa

GET    /api/v1/cash-drawer/sessions
POST   /api/v1/cash-drawer/sessions/open             -- opening float
POST   /api/v1/cash-drawer/sessions/:id/close        -- counted cash + variance
GET    /api/v1/cash-drawer/sessions/:id/events
POST   /api/v1/cash-drawer/events                    -- pay-in, pay-out

GET    /api/v1/bank-deposits
POST   /api/v1/bank-deposits

GET    /api/v1/petty-cash
POST   /api/v1/petty-cash
POST   /api/v1/petty-cash/:id/transactions

GET    /api/v1/due-orders                            -- unpaid tabs
POST   /api/v1/due-orders/:id/payments               -- settle

GET    /api/v1/corporate-accounts
POST   /api/v1/corporate-accounts
GET    /api/v1/corporate-accounts/:id/statement

GET    /api/v1/credit-notes
POST   /api/v1/credit-notes

GET    /api/v1/expenses
POST   /api/v1/expenses
PATCH  /api/v1/expenses/:id
GET    /api/v1/expense-categories
POST   /api/v1/expense-categories
```

## 6.8 Inventory API `[FEATURE FLAG: inventory]` (default ON per user decision)

```
GET    /api/v1/inventory/items
POST   /api/v1/inventory/items
PATCH  /api/v1/inventory/items/:id
GET    /api/v1/inventory/items/:id/movements

GET    /api/v1/inventory/batches
POST   /api/v1/inventory/batches                     -- on goods receipt

GET    /api/v1/recipes
POST   /api/v1/recipes                               -- attach to menu item or variant
PATCH  /api/v1/recipes/:id
GET    /api/v1/recipes/:id/ingredients
PUT    /api/v1/recipes/:id/ingredients               -- bulk replace

GET    /api/v1/suppliers
POST   /api/v1/suppliers
PATCH  /api/v1/suppliers/:id
GET    /api/v1/suppliers/:id/ledger
GET    /api/v1/suppliers/:id/stalls
POST   /api/v1/suppliers/:id/stalls

GET    /api/v1/purchase-orders
POST   /api/v1/purchase-orders
PATCH  /api/v1/purchase-orders/:id                   -- status transitions
POST   /api/v1/purchase-orders/:id/receive           -- partial or full
POST   /api/v1/purchase-orders/:id/cancel

POST   /api/v1/vendor-payments
GET    /api/v1/vendor-payments

GET    /api/v1/stock-issues
POST   /api/v1/stock-issues
GET    /api/v1/stock-returns
POST   /api/v1/stock-returns

GET    /api/v1/stock-adjustments
POST   /api/v1/stock-adjustments                     -- with reason

GET    /api/v1/waste-logs
POST   /api/v1/waste-logs

GET    /api/v1/raw-material-sales
POST   /api/v1/raw-material-sales

GET    /api/v1/inventory/low-stock                   -- below reorder point
```

## 6.9 Delivery API `[FEATURE FLAG: delivery]`

```
GET    /api/v1/delivery/zones
POST   /api/v1/delivery/zones
PATCH  /api/v1/delivery/zones/:id

GET    /api/v1/delivery/riders                       -- own fleet
POST   /api/v1/delivery/riders
PATCH  /api/v1/delivery/riders/:id
POST   /api/v1/delivery/riders/:id/block

GET    /api/v1/delivery/dispatchers
POST   /api/v1/delivery/dispatchers

GET    /api/v1/delivery/orders
POST   /api/v1/delivery/orders/:order_id/dispatch    -- assign rider
PATCH  /api/v1/delivery/orders/:order_id/status      -- picked_up|en_route|delivered|failed
POST   /api/v1/delivery/orders/:order_id/cod-confirmed

POST   /api/v1/delivery/cod-reconciliations
GET    /api/v1/delivery/cod-reconciliations

GET    /api/v1/delivery/third-party/configs
PUT    /api/v1/delivery/third-party/configs/:platform   -- foodpanda|careem|cheetay

POST   /api/v1/webhooks/foodpanda    [FEATURE FLAG: foodpanda]
POST   /api/v1/webhooks/careem       [FEATURE FLAG: careem]
POST   /api/v1/webhooks/cheetay      [FEATURE FLAG: cheetay]
```

## 6.10 Loyalty & Customer API `[FEATURE FLAG: loyalty | reviews]`

```
GET    /api/v1/customers
POST   /api/v1/customers
PATCH  /api/v1/customers/:id
GET    /api/v1/customers/:id/orders
GET    /api/v1/customers/:id/loyalty-balance

GET    /api/v1/loyalty/programs              [FEATURE FLAG: loyalty]
POST   /api/v1/loyalty/programs
GET    /api/v1/loyalty/tiers
POST   /api/v1/loyalty/tiers
POST   /api/v1/loyalty/transactions/earn
POST   /api/v1/loyalty/transactions/redeem
GET    /api/v1/loyalty/rewards
POST   /api/v1/loyalty/rewards

GET    /api/v1/marketing/campaigns
POST   /api/v1/marketing/campaigns
POST   /api/v1/marketing/campaigns/:id/send

GET    /api/v1/whatsapp/templates              [FEATURE FLAG: whatsapp_notifications]
POST   /api/v1/whatsapp/templates
POST   /api/v1/whatsapp/messages

GET    /api/v1/reviews/forms                   [FEATURE FLAG: reviews]
POST   /api/v1/reviews/forms
GET    /api/v1/reviews/responses
```

## 6.11 Reporting API

```
GET    /api/v1/reports/registry                      -- list of report keys + flags
GET    /api/v1/reports/<report_key>?from=&to=&outlet_id=&...&format=json|csv|pdf
GET    /api/v1/reports/<report_key>/schema           -- columns + filters meta
POST   /api/v1/reports/scheduled
GET    /api/v1/reports/scheduled
DELETE /api/v1/reports/scheduled/:id
GET    /api/v1/reports/saved
POST   /api/v1/reports/saved
```

Full list of `<report_key>` values + queries: see Part 14.

## 6.12 Compliance API `[FEATURE FLAG: fbr_compliance | pra_compliance]`

```
GET    /api/v1/compliance/tax-authorities
PUT    /api/v1/compliance/tax-authorities/:code
GET    /api/v1/compliance/fbr/credentials             -- masked
PUT    /api/v1/compliance/fbr/credentials
POST   /api/v1/compliance/fbr/test-connection
POST   /api/v1/compliance/fbr/submit/:order_id        -- manual force-submit
GET    /api/v1/compliance/fbr/queue
POST   /api/v1/compliance/fbr/queue/:id/retry
POST   /api/v1/compliance/fbr/queue/:id/abandon       -- requires manager + reason

GET    /api/v1/compliance/fiscal-invoices?from=&to=&status=
GET    /api/v1/compliance/fiscal-invoices/:id

GET    /api/v1/compliance/dashboard                   -- success rate, pending count

GET    /api/v1/audit-logs?module=&from=&to=&actor=&resource=
GET    /api/v1/audit-logs/export.csv

POST   /api/v1/data-deletion-requests                 -- customer GDPR-style
```

## 6.13 User & RBAC API

```
GET    /api/v1/users
POST   /api/v1/users
PATCH  /api/v1/users/:id
DELETE /api/v1/users/:id                              -- soft delete
POST   /api/v1/users/:id/reset-pin
POST   /api/v1/users/:id/reset-password
POST   /api/v1/users/:id/block                        -- instant; broadcasts WS event
POST   /api/v1/users/:id/unblock
GET    /api/v1/users/:id/audit-trail

GET    /api/v1/roles                                  -- effective roles for tenant
PATCH  /api/v1/roles/:role_key                        -- enable/disable per arch
PATCH  /api/v1/roles/:role_key/permissions            -- bulk replace

GET    /api/v1/users/:id/permission-overrides
POST   /api/v1/users/:id/permission-overrides
DELETE /api/v1/users/:id/permission-overrides/:override_id

GET    /api/v1/shifts/active
GET    /api/v1/shifts/:id
POST   /api/v1/shifts/:id/end
GET    /api/v1/shifts/:id/sales-summary

GET    /api/v1/users/:id/login-restrictions
PUT    /api/v1/users/:id/login-restrictions           -- bulk replace per day_of_week

GET    /api/v1/staff/attendance?from=&to=
POST   /api/v1/staff/attendance/check-in
POST   /api/v1/staff/attendance/check-out
```

## 6.14 Sync API

```
POST   /api/v1/sync/push                              -- batch upload
GET    /api/v1/sync/pull?since_hlc=
POST   /api/v1/sync/heartbeat
GET    /api/v1/sync/state/:device_id                  -- diagnostics
GET    /api/v1/sync/conflicts?since=
```

## 6.15 Notification API

```
GET    /api/v1/notifications
PATCH  /api/v1/notifications/:id/read
POST   /api/v1/notifications/mark-all-read
GET    /api/v1/notifications/preferences
PUT    /api/v1/notifications/preferences
POST   /api/v1/notifications/test                     -- owner verifies WhatsApp/email path
```

## 6.16 Worked Example — Create Order

```
POST /api/v1/orders
Authorization: Bearer <pos-jwt>
X-Device-Id: 7c1a...
X-Device-Sig: <ecdsa>
X-Idempotency-Key: 01HG5XYZ...   (ULID)
Content-Type: application/json
```
```ts
// Request schema (Zod)
const CreateOrderSchema = z.object({
  id: z.string().length(26),                          // ULID, generated by client
  outlet_id: z.string().uuid(),
  business_day_id: z.string().uuid(),
  register_id: z.string().uuid(),
  order_type: z.enum(['dine_in','takeaway','delivery','advance','catering']),
  table_id: z.string().uuid().nullable(),
  waiter_user_id: z.string().uuid().nullable(),
  customer_id: z.string().uuid().nullable(),
  delivery: z.object({
    rider_id: z.string().uuid().nullable(),
    customer_name: z.string(),
    customer_phone: z.string(),
    address: z.string(),
    geo: z.object({ lat: z.number(), lng: z.number() }).optional(),
  }).nullable(),
  platform_pricing: z.enum(['restaurant','foodpanda','careem','cheetay','own_app']),
  menu_version_id: z.string().uuid(),
  items: z.array(z.object({
    id: z.string().length(26),
    menu_item_id: z.string().uuid(),
    variant_id: z.string().uuid().nullable(),
    qty: z.number().positive(),
    unit_price_pkr: z.number(),
    modifiers: z.array(z.object({ modifier_id: z.string().uuid(), qty: z.number().positive(), unit_price_pkr: z.number() })),
    special_instructions: z.string().max(500).nullable(),
  })).min(1),
  discount_pct: z.number().min(0).max(100).default(0),
  gst_pct: z.number().min(0).max(50),
  service_charge_pct: z.number().min(0).max(50),
  remarks: z.string().max(2000).nullable(),
  hlc_timestamp: z.string(),
  client_now: z.string().datetime(),
});
```

```ts
// 200 Response
{
  id: "01HG5XYZ...",
  bill_number: 158,
  plt_number: "PLT-0000158",
  status: "open",
  subtotal_pkr: 1620.00,
  discount_pkr: 0,
  gst_pkr: 259.20,
  service_charge_pkr: 0,
  total_pkr: 1879.20,
  created_at: "2026-04-29T15:32:00Z",
  server_hlc: "...",
  fbr: { status: "queued", invoice_number: null }
}
```

Error codes specific to this endpoint: `OUTSIDE_SHIFT_HOURS`, `BUSINESS_DAY_NOT_OPEN`, `MENU_VERSION_INVALID`, `TABLE_OCCUPIED`, `ITEM_UNAVAILABLE`, `IDEMPOTENCY_REPLAY`, `OUTLET_FORBIDDEN`, `INVALID_PRICING_PLATFORM`.

---

# PART 7 — ELECTRON.JS POS APP (DESKTOP)

The POS desktop app is the most performance-critical surface. Every interaction is measured in milliseconds. This section is the single source of truth for `apps/pos-desktop`.

## 7.1 App Architecture

### Process model

Electron's two-process model is used as designed:

- **Main process** (`apps/pos-desktop/src/main/`): owns the lifecycle, all native integrations (printer, cash drawer, mDNS, file system, OS keychain), the SQLCipher database connection (single writer), the sync engine, the local Socket.io server, and the auto-updater. Single-threaded by design — no contention on SQLite.
- **Renderer process** (`apps/pos-desktop/src/renderer/`): React UI only. **No** direct DB access. **No** Node integration. Talks to main exclusively via `contextBridge`-exposed IPC.
- **Worker thread (in main)**: a dedicated `node:worker_threads` worker for the sync engine + report query offloading so heavy work never blocks the renderer.
- **Helper renderer windows**: KDS view and customer-facing display are separate `BrowserWindow` instances, sharing the same main process.

### IPC channels (typed, every message defined in `@pos/ipc-contracts`)

All channels are namespaced `pos:<domain>:<action>`. Renderer→Main are `invoke` (request/response); Main→Renderer are `send` (one-way events).

Renderer → Main (`invoke`):
- `pos:auth:login` `{ user_id, pin }` → `{ shift_session_id, user, permissions, role_keys }`
- `pos:auth:lock`, `pos:auth:unlock`, `pos:auth:logout`
- `pos:order:create`, `pos:order:update`, `pos:order:add_item`, `pos:order:remove_item`, `pos:order:hold`, `pos:order:release`, `pos:order:void`, `pos:order:print_kitchen`, `pos:order:print_receipt`
- `pos:payment:tender`, `pos:payment:wallet_initiate`, `pos:payment:wallet_verify`
- `pos:menu:get_for_outlet`, `pos:menu:availability_toggle`
- `pos:table:get_grid`, `pos:table:transfer`, `pos:table:merge`
- `pos:business_day:open`, `pos:business_day:close`
- `pos:cash_drawer:open`, `pos:cash_drawer:event`
- `pos:bills:search`, `pos:bills:reprint`
- `pos:sync:trigger_now`, `pos:sync:status`, `pos:sync:pause`, `pos:sync:resume`
- `pos:diagnostics:run` → returns DB integrity, last sync, queue depth, printer status

Main → Renderer (`send`):
- `pos:sync:progress` `{ phase, sent, accepted, conflicted, total }`
- `pos:sync:complete`
- `pos:network:online`, `pos:network:offline`
- `pos:order:remote_update` (something synced from cloud affects current order)
- `pos:menu:remote_update` (menu changed; refresh)
- `pos:item:availability_changed`
- `pos:user:blocked` (force logout if matches current user)
- `pos:kitchen:ticket_status_changed`
- `pos:notification:new`
- `pos:update:available`, `pos:update:ready_to_install`

### preload.ts

```ts
import { contextBridge, ipcRenderer } from 'electron';
import type { IPCContracts } from '@pos/ipc-contracts';

const api: IPCContracts = {
  invoke: (channel, payload) => ipcRenderer.invoke(channel, payload),
  on: (channel, cb) => {
    const handler = (_e: unknown, payload: unknown) => cb(payload);
    ipcRenderer.on(channel, handler);
    return () => ipcRenderer.off(channel, handler);
  },
};
contextBridge.exposeInMainWorld('pos', api);
```

Security (also in 7.4): `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`.

### Database integration: `better-sqlite3`

Chosen over `node-sqlite3` (async): synchronous API matches our single-writer pattern, avoids callback storms, performs ~2x faster on small queries, integrates trivially with SQLCipher fork (`@journeyapps/sqlcipher` or compiled `better-sqlite3-multiple-ciphers`). Justified for Electron because all DB calls happen in the main process / worker; UI is never blocked because UI never queries directly.

### Printer integration

- Library: `node-thermal-printer` for ESC/POS commands.
- Adapter pattern in `packages/printer`: `BixolonAdapter`, `EpsonTMm30Adapter`, `GenericESCPOSAdapter`. Selection per `thermal_printers.driver_key`.
- Connection types supported: USB (via node-usb), Network (raw TCP 9100), Bluetooth (post-MVP).
- Receipt template engine: Handlebars with custom helpers for ESC/POS bitmap injection (QR code printing for FBR), Urdu rendering uses pre-rasterized PNG strips because most Pakistani thermal printers cannot render Urdu fonts directly.

### Auto-updater

- `electron-updater` with `provider: generic` pointing at R2 (`https://updates.posplatform.pk/<channel>/<app>/`).
- Update check on boot + every 4h.
- Behavior:
  - **Background download** if `app_versions.is_minimum_required = false`.
  - **Forced update** if minimum required version > installed: app refuses to operate, displays "Update required" with progress.
- Code signing: Windows EV cert (issued to your company); macOS Developer ID (post-MVP).
- Update integrity: SHA-256 verified against `app_versions.sha256_checksum`.

### Offline detection

Dual-channel as described in Part 5.5. Implemented in `main/network/online-detector.ts`. Emits `pos:network:online|offline` to all renderers and to the sync engine.

## 7.2 POS UI Architecture (React)

### State management: **Zustand**

Justified over Redux:
- POS state is mostly UI + ephemeral (active order, current user, modal stack). Persisted state is in SQLite.
- Zustand has zero boilerplate and 1KB runtime.
- Selectors prevent re-renders that Redux requires `connect`/`useSelector` discipline for.
- Redux Toolkit is overkill for a single-tenant single-screen app.

Store structure:
```
stores/
  authStore.ts          // current user, shift_session_id, permissions
  activeOrderStore.ts   // the order being built
  menuStore.ts          // menu data (mirrored from local DB on user change)
  tablesStore.ts        // table grid + statuses
  ticketsStore.ts       // active kitchen tickets (KDS window only)
  syncStore.ts          // online flag, queue depth, last sync, errors
  uiStore.ts            // modal stack, theme, language
```

### UI component library: **custom design system in `@pos/ui-pos`**

Not shadcn / Material / Ant. Reasons:
- Touch targets must be 60×60px minimum (POS-spec). Stock libraries default 32–40px and need extensive overrides.
- Pakistani staff often have low literacy; we need icon-first variants of every component.
- Receipt-printer-aware components (e.g. `PriceDisplay` formats with Pakistani grouping `1,00,000`).
- Performance: stripped-down Radix primitives where useful (Dialog, Popover) without their styling layer.

Component inventory: `Button`, `IconButton`, `NumPad`, `Keypad` (PIN), `ProductTile` (large image + price + 86 indicator), `OrderLineRow`, `TabBar`, `TableTile`, `SectionGrid`, `PriceDisplay`, `TimerBadge` (SLA), `OfflineBanner`, `SyncProgress`, `KitchenCard`, `Modal`, `ConfirmDialog`, `PinPromptModal`, `ToastStack`.

### Routing strategy

**No router**. Justified: the POS is a single-screen app. "Pages" are mounted as full-screen overlays via the `uiStore.activeOverlay` state. This avoids URL state and simplifies offline reload (the app boots into the same overlay it was on via persisted `uiStore` snapshot in `localStorage` of the renderer).

### Real-time

- Renderer connects to **local** Socket.io (main process) for instant LAN events.
- Main process bridges to cloud Socket.io when online; events from cloud are forwarded to renderer.
- Disconnect handling is inside the bridge; renderer always sees a single "socket" (the local one) and is unaware of online/offline transitions in real-time terms.

### Data fetching pattern

TanStack Query (React Query) v5, configured with:
- `staleTime: 0` for order data (always re-read from local DB).
- `staleTime: 30s` for menu (cached, invalidated on `pos:menu:remote_update`).
- `queryFn` wraps `window.pos.invoke('pos:...')` calls; never hits HTTP from the renderer.

### Receipt printing flow

1. Renderer triggers `pos:order:print_receipt` with `order_id`.
2. Main loads order from local DB, builds the receipt model, runs the Handlebars template into a sequence of ESC/POS commands.
3. For FBR-enabled clients: includes the FBR invoice number + QR (PNG bitmap from `pos-receipts/<order_id>/qr.png` cached locally; if FBR submission queued, prints "FBR Pending — Invoice TBD" and a fallback QR encoding the local order ID).
4. Main sends to selected `thermal_printers.id` adapter; adapter retries 3x on failure; logs `print_jobs` row.
5. Result returned to renderer; toast on success/failure.

### Persistent offline banner

Fixed top bar, 32px tall, only visible when `syncStore.isOnline === false` OR `syncStore.outboxDepth > 0`:
```
[ icon ] Offline mode — 24 records pending sync   [ Show details ]
```
Colors: amber `#F59E0B` background, dark text. Never dismissable.

## 7.3 POS Screen Specifications

Each screen is enumerated with: purpose, primary actor, layout, key components, validation rules, audit events, and edge cases.

### Screen 1 — Login (PIN)

- **Purpose**: Authenticate cashier/waiter/kitchen on a registered device.
- **Layout**: Centered. User photo grid (max 12; if more, paginate). Selected user fills the right side; PIN pad on bottom-right. Shift-hours warning banner above pad if user is outside window.
- **Components**: `UserCard`, `PinKeypad`, `OfflineBanner` (always), `LanguageSwitcher`, `SettingsCog` (limited — only printer/network).
- **Validations**: PIN length 4–6 digits, numeric only. Rate limiting at 5 attempts per 15 min lockout (per-user, per-device, enforced in main).
- **Audit**: `auth.login`, `auth.login_failed`, `auth.locked` rows in `audit_logs_local` with sync flag.
- **Edge cases**: outside-shift attempt → prompt for manager PIN override; user blocked while logged in → forced logout with toast.

### Screen 2 — Business Day Opening

- **Purpose**: Begin a new business day before any order.
- **Layout**: Confirmation card with date (server-derived PKT), opening cash float input (large numeric), "Manager PIN" field, "Start Day" button.
- **Components**: `DateBadge`, `MoneyInput`, `PinPromptInline`.
- **Validations**: cannot open a day if previous day for same outlet is `open` or `draft` (must be `closed` or `locked`). Cannot open future date.
- **Audit**: `business_day.opened`.
- **Edge cases**: returning to a `draft` day from earlier (created with "New Date" but not started) → resume that row.

### Screen 3 — Main Order Entry (the most critical screen)

Layout (12-inch landscape baseline, 1280×800 minimum):

```
+----------------------------------------------------------------------+
| [Offline banner if active]                                          |
+----------------------------------------------------------------------+
| LEFT: Cart (340px)         | CENTER: Items (760px)     | RIGHT: Order|
|                            |                           | meta (180px)|
|                            |                           |             |
| - Item 1  qty -+ 1,290.00  | [Pizza] [FastFood] [Bar]  | Type:        |
| - Item 2  qty -+   220.00  | [Bakery] [Extra] [Deals]  | (Dine-In v) |
| - Item 3  ...               | [Remarks]                  | Table: T22  |
|                            |                           | Waiter: Ali |
|                            | +------+ +------+ +------+| Section: PH |
| Sub-total       1,620.00   | | Item | | Item | | Item ||             |
| Discount %      [   10  ]  | | tile | | tile | | tile ||             |
| GST %           [  16  ]   | +------+ +------+ +------+| Platform:    |
| Service Chg %   [   0  ]   | | ...  | | ...  | | ...  || (Restaurant)|
|                            | +------+ +------+ +------+|             |
| Grand Total     1,879.20   |                           | SLA: 3:42   |
|                            | (paginated, 12-16 per page)            |
| [ HOLD ]  [ SAVE & PRINT ]                                          |
| [ DISCOUNT ] [ REMARKS ] [ PAY ]                                    |
+----------------------------------------------------------------------+
```

Details:
- **Cart line item**: name (left), qty controls (− / number / +), unit price, line total. Tap line for modifiers/remarks. Long-press for void (PIN if printed to kitchen).
- **Item grid**: 4 columns (16-inch), 3 columns (12-inch). Each tile 160×160 (12-inch) showing image (top 70%), name (one line), price (large bold). Greyed with red "86" badge if `item_availability_toggles` says unavailable. Variant items open a chooser modal (S/M/L/XL).
- **Order type selector**: single tap toggles between Dine-In, Takeaway, Delivery, Advance, Catering. Switching while order has items prompts confirmation.
- **Table selector** (Dine-In): opens a modal with hall sections (Party/Family/Gents/Open per Pizza Planet baseline, or whatever the outlet has configured) and table grid. Tables color-coded:
  - Green: free
  - Red: occupied (with order count)
  - Yellow: reserved
  - Blue: bill printed, awaiting payment
  - Grey: out of service
- **Waiter assignment**: dropdown filtered to active waiters on shift; required for Dine-In; optional for Takeaway.
- **Delivery fields**: rider dropdown (own fleet) or third-party indicator if from webhook. Customer name, phone, address autocomplete from past customers.
- **Discount %**: 0–100; > tenant `large_discount_alert_threshold` triggers manager PIN.
- **GST/Service Charge %**: defaults from `outlet_tax_profiles` matching the order type; cashier can edit only if they have `order:tax_override` permission.
- **Subtotal/Total**: large 28px bold; updates on every change.
- **Action buttons** (60px tall):
  - SAVE: persists order, prints kitchen ticket(s) by station, prints receipt only if paid.
  - HOLD: saves as `hold_orders`, returns to empty cart.
  - PAY: opens Screen 4.
  - REMARKS: opens free-text editor (max 2000 chars).
  - DISCOUNT: opens detailed discount modal.
- **Platform pricing switch**: shows current platform; tap to switch when permitted; recalculates line totals from `product_platform_prices`.
- **Quantity +/-**: long-press for direct entry; max 99.
- **SLA timer**: visible per-order-type target (e.g., Dine-In 12 min, Takeaway 8 min, Delivery 25 min). Shown in the order meta panel; turns amber at 80% of target, red at 100%, flashing red beyond.
- **Token number**: after SAVE, the assigned token (e.g., `T-42`) flashes in a toast and prints on the customer ticket.
- **Special instructions per line**: tap a cart row → modal with quick chips ("No onion", "Extra spicy", "Less salt") + free text.

### Screen 4 — Payment

- **Layout**: top — order summary (read-only); middle — payment method selector (six large buttons: Cash, Card, JazzCash, Easypaisa, SadaPay, Split, Due Tab); bottom — method-specific panel.
  - **Cash**: tendered amount keypad, change auto-calculated, denomination quick-buttons (50, 100, 500, 1000).
  - **Card**: reference number input, approval code, card last-4 (optional), terminal selector.
  - **JazzCash/Easypaisa/SadaPay**: amount confirmation → QR code displayed → backend polls webhook every 1.5s for up to 90s; success/timeout shown.
  - **Split**: line entries `(method, amount)`; sum must equal total before "Confirm" is enabled.
  - **Due Tab**: customer search (phone), credit limit check vs `corporate_accounts.credit_limit_pkr`; manager PIN if over limit.
- **Manager-PIN gates**: due-over-limit, large discount, void.
- **On confirm**: `payments` rows inserted, `orders.status` → `paid`, kitchen ticket re-printed if items added since last print, receipt printed.

### Screen 5 — Hold Orders

- Grid of `hold_orders` cards (10 per page) with: customer/table label, item count, total, time held, who held it.
- Single tap to recall → returns to Screen 3 with the cart populated.
- Long-press to delete (manager PIN if any items printed).

### Screen 6 — Shift Close

- **Layout**: cash count by denomination (1000s, 500s, 100s, 50s, 20s, 10s, 5s, 1s) on the left; expected cash and variance on the right.
- Variance = counted − expected. If `|variance| > tenant.cash_variance_alert_threshold_pkr`, reason field is required.
- Manager PIN required to close.
- On close: `cash_drawer_sessions.closed_at`, `daily_cash_books` recomputed, `daily_settlements` upserted, all open `hold_orders` of this shift listed for manager review.

### Screen 7 — Bill Inquiry

- Search by Bill#, PLT-, customer phone, or date range.
- Results in a list with key fields. Tap to view full bill, reprint, or void.
- Reprint uses original `menu_versions` snapshot for accurate historical reproduction.

### Screen 8 — KDS View (separate window or device)

- Multi-column kitchen ticket cards. Default 4 columns at 1080p.
- Card content: order#, table/type, items (with modifiers and remarks), elapsed time.
- Color states by `target_prep_seconds` from `kitchen_stations`:
  - Green < 50% target
  - Yellow 50–80%
  - Red 80–120%
  - Flashing red > 120%
- Audio: short ping on new ticket; can be silenced at the device level.
- Actions: tap an item → mark in-progress (per-item state); tap BUMP (whole ticket) → ready; tap RECALL (last 5) → unbumps.
- Station filter dropdown (top bar): show only items routed to this station per `kitchen_routing_rules`.
- Offline indicator (top-right) when LAN-only.

### Screen 9 — Customer-Facing Display

- Mirror of cart with the running total. Promotional slideshow (configured images from R2) when idle.
- FBR receipt preview after payment (compliant layout) for the customer to verify before walking away.
- Renderer is read-only; subscribes to `pos:order:remote_update` for the active order.

### Additional flows

- **Manager Override modal** (global): triggers anywhere a permission gate fails. Shows reason field, manager PIN. On success returns an override token consumed by the next request.
- **Settings (limited)**: printer selection, language toggle (en/ur), reduce motion, font size, sound on/off. Excludes any tenant config (that lives in dashboard).
- **Diagnostics screen** (admin-PIN-gated): DB integrity check, last sync details, queue depth, printer test, network test (cloud + LAN), license key info, app version.

## 7.4 Electron Security

- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` on every `BrowserWindow`.
- `webPreferences.preload` is the only Node-capable file the renderer touches; preload uses `contextBridge` exclusively.
- `webSecurity: true`, `allowRunningInsecureContent: false`.
- Strict Content Security Policy injected via `session.defaultSession.webRequest.onHeadersReceived`:
  ```
  default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:;
  connect-src 'self' https://api.posplatform.pk wss://api.posplatform.pk;
  ```
- No `remote` module (deprecated and disabled).
- All renderer-loaded HTML/JS is bundled into the asar; no external URL is ever loaded into a `BrowserWindow`.
- IPC handler validation: every `ipcMain.handle` channel validates its payload via Zod from `@pos/ipc-contracts`. Invalid payloads logged + rejected.
- File system access: only the app's user-data directory; no arbitrary path reads from renderer requests.
- TLS pinning: cloud API certificate fingerprint hardcoded; mismatch refuses to sync (alerts MITM).
- Local Socket.io binds to `127.0.0.1` and the LAN interface only; not externally reachable.

## 7.5 App Packaging & Distribution

- **Build tool**: `electron-builder` with the following targets:
  - Windows: `nsis` installer (.exe) + `portable` (.zip) for kiosks without admin rights. Architectures: x64.
  - Future: macOS DMG and Linux AppImage (post-MVP).
- **Code signing (Windows)**: SignTool with EV cert; SmartScreen reputation bootstrapped via initial signed releases.
- **Auto-update channel layout** in R2:
  ```
  pos-updates/
    pos-desktop/stable/latest.yml
    pos-desktop/stable/PosDesktop-Setup-1.4.2.exe
    pos-desktop/stable/PosDesktop-Setup-1.4.2.exe.blockmap
    pos-desktop/beta/...
  ```
- **Version enforcement**: app reads `app_versions` table on cloud heartbeat; if the cloud row marks `is_minimum_required = true` and the device's installed version is lower, the app forces an update before allowing operations.
- **Update UX**: silent download in the background; on next launch (or after "Restart now" prompt during idle), updates apply via Squirrel restart.
- **Rollback**: revoking a bad release — superadmin sets `app_versions.is_yanked = true`; the auto-updater stops serving that version and clients on it are pushed to the previous stable.

---

# PART 8 — WEB DASHBOARD (Next.js)

`apps/web-dashboard` serves owners, managers, partners, HQ admins, and franchisees. Single Next.js 14 App Router project; access scope is enforced server-side via the JWT (Part 4.2) and RLS (Part 3).

`apps/superadmin-web` is a **separate** Next.js project with its own auth context (Part 4.1).

## 8.1 Architecture

- **Next.js 14 App Router**, Node runtime (not Edge): we need Node-only modules (pg pooling helper, jose for JWT verify, sharp for image processing).
- **Rendering strategy**:
  - **Server Components** for read-heavy pages: dashboards, reports, lists. Fetch via direct DB read (read replica via `pos_readonly` user) or via the API — we standardize on **API calls only** to keep RLS consistent and avoid two code paths.
  - **Client Components** for interactive bits: filters, drag-and-drop menu builder, real-time order list.
- **API route layer**: Next.js API routes act as a thin proxy adding the user's JWT and forwarding to `apps/api`. Avoids exposing API directly to the browser when domains differ; sets httpOnly cookies for refresh.
- **Data fetching client**: TanStack Query 5 + a tiny `apiClient` wrapper. Mutations always invalidate the relevant query keys. Server-side fetches use `fetch` with `next: { revalidate: 0 }` for live data.
- **Auth middleware**: `middleware.ts` validates the access token cookie on every protected route; redirects to `/login` on failure. Refresh handled by a dedicated `/auth/refresh` route hit silently when access expires.
- **Real-time**: Socket.io client connects to `wss://api.posplatform.pk/ws/dashboard/<client_id>` after auth. Events drive query invalidations (e.g., `order:created` invalidates `orders.live`).
- **i18n**: `next-intl` with English + Urdu, RTL toggling.
- **Styling**: Tailwind CSS + Radix Primitives + custom design tokens shared with `@pos/ui-dashboard`.
- **Forms**: React Hook Form + Zod resolvers from `@pos/validators` (single source of truth with API).
- **Charts**: Recharts (composable, tree-shakable).
- **Tables**: TanStack Table for sorting/filtering; pagination cursor-based via API.
- **PDF/CSV exports**: Server-rendered via API (Puppeteer for PDF, Node CSV streams). Browser does not generate.

## 8.2 Dashboard Screens

### Owner Dashboard (`/`)

- **Top KPI strip**: today's revenue (vs yesterday/last week), orders count, AOV, table turnover (Dine-In only), gross margin estimate.
- **Multi-outlet selector**: shows when client has > 1 outlet. "All" view aggregates with offline-day flagging.
- **Revenue trend chart**: 7/30/90-day toggle, line chart with hover tooltips.
- **Top 10 items today** (table with qty + revenue).
- **Active orders count per branch**: live tile updated by WebSocket.
- **Branch online/offline status panel**: traffic-light indicator per branch + last-heartbeat time + "Check now" button (forces probe per Part 5.6).
- **Recent voids (last 24h)**: list with cashier, amount, reason; quick link to void detail.
- **Low stock alerts** (when `inventory` flag on): items below reorder point, with on-hand qty.
- **Pending FBR submissions** (when `fbr_compliance` on): count + retry status; click to see queue.
- **Staff currently on shift**: list with start time, role, outlet.
- **Notifications drawer** (right-edge slide-in): all unread platform notifications.

### Manager Dashboard (`/manager`)

- Same shape as Owner but **outlet-scoped** (read from `outlet_scope` claim).
- Adds **Active orders list** with full status pipeline view (open→kitchen→ready→paid).
- **Void/refund approval queue**: server-side eligible items requiring sign-off.
- **Cash drawer status**: opening float, expected cash, last events.
- **Pending reconciliations**: rider COD, third-party platform deltas, bank deposits not matched.
- **Kitchen performance**: avg ticket time, on-time %, station load.
- **Real-time SLA breaches**: orders past target.

### Reporting Module (`/reports`)

- Sidebar: report categories (Sales, Order/Invoice, Variant/Item, Financial, Due, Inventory, Delivery, Customer, Review, Compliance, Cancelled).
- Report runner page: filter panel (date range with PKT enforcement, outlet, brand, order type, user, category), result table, export buttons (CSV, PDF, JSON), "Save" (creates `saved_reports` row), "Schedule" (creates `scheduled_reports`).
- **Offline-day flagging**: when a report's date range overlaps days where any branch was offline, a yellow banner lists those (branch, dates) and the report includes an `is_offline_period` boolean column.
- Each report page lazy-loads its specific column config from `/api/v1/reports/<key>/schema`.
- Full report inventory + queries in **Part 14**.

### Menu Management (`/menu`)

- Visual builder with three panels: categories (left), items in selected category (center), item editor (right).
- Drag-and-drop reorder via `dnd-kit`. Reorder commits one batch PATCH to `/api/v1/menu/categories/reorder` or `/items/reorder`.
- **Bulk price update**: select N items, set new price OR ±pct OR per-platform price; preview before apply.
- Platform pricing tab on item editor: restaurant / foodpanda / careem / cheetay / own_app fields.
- **86 toggle** per item (broadcasts WebSocket to all outlets).
- **Combo builder**: pick component items, pick rules ("choose 1 of", "all included"), set combo price.
- **Modifier groups**: define groups (e.g., "Pizza toppings"), attach to items.
- **Menu version history**: list of `menu_versions`; preview, restore (creates a new version from snapshot), publish, push to branches (Arch C only).
- **Outlet menu overrides**: per-outlet hidden items / price tweaks via `outlet_menu_overrides`.

### User Management (`/users`)

- Staff list with filters (role, outlet, on-shift now). Each row shows shift status badge.
- Create/edit user modal: name, phone, email, CNIC, role(s), outlet(s), PIN (auto-generated, must change on first login), shift restrictions.
- **Role toggle per architecture**: settings panel listing all roles with on/off (per user decision: roles toggleable). System roles cannot be disabled if they have active users.
- **PIN reset**: button on user row; new PIN displayed once.
- **Shift schedule editor**: weekly grid with `user_login_restrictions` per day-of-week.
- **Permission overrides**: advanced section to grant/revoke individual permissions on top of role.
- **Block/Unblock**: instant block; broadcasts WS event; stores `blocked_users_log` + reason.

### Settings (`/settings`)

Multi-tab page with **section-level feature-flag awareness** — hides modules whose flag is OFF.

Tabs:
1. **General**: tenant info, NTN/STRN, logos, time zone (read-only PKT), currency (read-only PKR).
2. **Feature flags**: read-only list with effective state and source (plan default vs override). Write access only for superadmin.
3. **Tax**: GST default, service charge default, per-outlet tax profiles editor.
4. **Payments**: enabled methods, JazzCash/Easypaisa/SadaPay credentials (encrypted; never displayed back fully).
5. **Receipts**: receipt template editor (live preview), printer test.
6. **Delivery**: zones, riders, third-party platform configuration (per-outlet enable/disable, API key fields if not set in env).
7. **FBR/PRA** (when flag on): tax authority credentials, test connection, manual submission console.
8. **Theme**: dark/light/system + accent color picker (within superadmin-allowed palette).
9. **Notifications**: per-event channel preferences (in-app/email/WhatsApp/SMS).
10. **Reports**: per-report enable/disable (default ON per user decision), schedule list.
11. **Loyalty / Reviews** (flag-gated tabs): program, tiers, rewards, review forms.
12. **Inventory** (flag-gated): reorder defaults, waste reasons, costing method (FIFO/WAVG).
13. **Audit logs**: searchable log viewer with filters (module, actor, date, resource).
14. **Backup & data**: trigger manual backup, view recent automated backups, request data export.

### Order workspace (`/orders`)

- Live list of today's orders with status pipeline view, filter chips, search.
- Drill-down per order: full lifecycle (status history), audit trail, kitchen tickets, payments, FBR submission, delivery status.
- Manager actions: void (with reason), refund (with split refund vs full), reprint, transfer to another business day (rare; requires PIN + reason).

### Inventory workspace (`/inventory`) `[FEATURE FLAG: inventory]`

- Stock-on-hand table with reorder thresholds.
- Purchase orders module (lifecycle Draft→Sent→Partially Received→Received→Cancelled).
- Vendor management + ledger view.
- Recipe editor: pick a menu item/variant; map ingredients with qty, unit, waste %; live cost preview.
- Stock issue / return forms.
- Waste log entry.
- Raw material sale entry.

### Compliance workspace (`/compliance`) `[FEATURE FLAG: fbr_compliance | pra_compliance]`

- Submission status dashboard: success rate, queue depth, recent failures.
- Queue browser: per-invoice status, retries, error message; manual retry / abandon (with reason + PIN).
- Test connection page.
- Compliance gap report (when flag re-enabled after off period, lists the gap window).

### Loyalty workspace (`/loyalty`) `[FEATURE FLAG: loyalty]`

- Program editor (earn rate, redemption rate).
- Tiers (silver/gold/platinum thresholds).
- Rewards catalog.
- Customer search with point balances.
- Campaign builder + send (uses WhatsApp templates).

### Reviews workspace (`/reviews`) `[FEATURE FLAG: reviews]`

- Form builder (questions, type, required).
- Response browser with filters.
- Aggregated insights per question, per item.

## 8.3 Super Admin Panel (`apps/superadmin-web`)

Separate Next.js app, separate auth, IP-allowlisted. Tabs:

- **Clients**: list with status filter, MRR; row → detail page.
- **Client detail**: profile, plan, custom pricing, branches, devices, license keys, feature flags (toggle every module per client), audit logs (filterable by module, date — satisfies user's fraud-investigation requirement), support tickets.
- **Subscription plans**: CRUD.
- **License keys**: bulk generation, revocation.
- **Branch fleet status**: real-time map/grid of every branch across all clients with online/offline indicator.
- **Audit logs (platform-wide)**: full filterable view across all clients.
- **Theme configuration**: per-client color palettes (live preview).
- **App versions**: upload new builds, manage stable/beta/canary channels, mark minimum-required versions, yank releases.
- **Platform invoices & billing**: aging report, mark paid, send reminders.
- **Support tickets**: queue with priority, assignment, internal notes.
- **Platform metrics**: MRR, ARR, churn, active clients, total branches, total devices, total daily orders processed, sync queue health.

---

# PART 9 — MOBILE APP (React Native + Expo)

`apps/mobile` for iOS + Android. Built with Expo SDK 51 + EAS Build for OTA updates.

## 9.1 Target Users

1. **Business owner (primary)**: revenue at a glance, void approvals, branch alerts.
2. **Branch manager**: void/refund approvals, shift summaries, low stock alerts.
3. **Super admin (secondary)**: lightweight platform health view on the go (full superadmin work happens on web).

Partner / franchisee owners use the same app with their existing tenant credentials — the screens adapt to permissions.

No cashier / waiter / kitchen flows in the mobile app. POS work stays on the desktop.

## 9.2 Architecture

- **Expo SDK 51** (managed workflow). EAS Build for binaries; EAS Update for OTA on minor changes.
- **Navigation**: Expo Router (file-system routing).
- **State**: Zustand (shared pattern with POS).
- **Data**: TanStack Query.
- **Auth**: same `apps/api` Auth context 2; tokens stored in `expo-secure-store` (Keychain/Keystore).
- **Real-time**: Socket.io client to `wss://api.posplatform.pk/ws/dashboard/<client_id>`.
- **Offline behavior**: read-only cache via TanStack Query persist (AsyncStorage). No write while offline (mobile is supervisor-class; mutations require online).
- **Biometric auth**: `expo-local-authentication` for re-entry after backgrounding (>5 min).
- **Crash & analytics**: Sentry React Native.
- **Feature flags**: pulled at login + every 5 min; caches in Zustand; same `feature_flags` table.

## 9.3 Screens

1. **Login**
   - Phone + OTP primary; email + password fallback.
   - Optional biometric enrolment after first successful login ("Use Face ID next time").
   - On unlock: biometric or 6-digit app PIN.
2. **Home**
   - Today's revenue (large), Δ vs yesterday, orders count, AOV.
   - Branch status grid (small tiles, color-coded).
   - Alerts strip: pending void approvals, branch offline, large discount, cash variance.
   - Quick actions: "Approve voids", "Today's reports", "Branch status".
3. **Orders (live)**
   - Outlet filter, status chips, search.
   - Tap order → detail with timeline, payments, items.
   - Owner can call cashier (one-tap dial) or open chat (post-MVP).
4. **Void / Refund Approval Queue**
   - List of items requiring sign-off with reason and amount.
   - Tap → review → Approve (PIN) / Reject (with comment).
   - Decisions emit WebSocket events back to POS terminal.
5. **Reports (mobile-optimized)**
   - Curated subset: Sales Summary, Daily Cash Book, Top Items, Cashier-wise, Hourly Sales, Order Type Wise.
   - Full reports remain on web; mobile shows top-10 lists + key totals + chart.
   - Date range presets: Today, Yesterday, This Week, Last 7 Days, This Month.
6. **Branches**
   - List of outlets with on/off + last heartbeat. Tap to see device list, force probe, view today's KPIs.
7. **Notifications**
   - All notifications, unread badge, read state synced to server.
   - Filters: critical, financial, operational, system.
   - Tap → deep link to relevant screen (order, void queue, report).
8. **Settings**
   - Account info, biometric toggle, notification preferences (channel + event), language switch (en/ur), logout, app info.
9. **Super admin extras** (only visible if logged-in user is `superadmin_users`)
   - Platform health: queue depth, error rate, branch fleet aggregate.
   - Top alerts: clients with branches offline > 30 min, FBR success rate < 95%.

## 9.4 Push Notifications

- **Service**: Expo Notifications, backed by FCM (Android) and APNs (iOS).
- **Token registration**: on login, device sends push token to `/api/v1/notifications/devices`.
- **Server delivery path**: `notifications` row inserted → a worker (`whatsapp-send`-style queue, separate `mobile-push`) checks recipient preference → calls Expo Push API → delivery receipts logged.
- **Critical alert types** (always pushed regardless of preference):
  - Branch offline > 5 min
  - Unauthorized cash drawer open
  - Void > tenant threshold pkr
  - Cash variance > tenant threshold
  - Discount > tenant threshold
  - FBR success rate < 95% (for the tenant)
  - Subscription past due
- **Other types** (preference-driven): new daily summary, low stock, scheduled report ready, support ticket reply.
- **Deep linking**: payload includes `screen` + `params`; Expo Router handles cold-start and warm-start cases.
- **Quiet hours**: per-user preference window (PKT); critical alerts bypass.

## 9.5 Building & Distribution

- **EAS Build profiles**: `development` (simulator + dev client), `preview` (internal testers), `production`.
- **iOS distribution**: TestFlight for beta; App Store for prod.
- **Android distribution**: Internal testing track → Closed track → Production track on Google Play.
- **OTA updates**: EAS Update channels mirror release channels; runtime versions bumped only when native code changes.
- **Versioning**: same semver as desktop; minor bumps via OTA, major bumps via store release.
- **Privacy & permissions**: notifications, camera (for QR scan reuse, post-MVP), biometrics. Privacy policy linked at signup.

---

# PART 10 — FBR/PRA COMPLIANCE MODULE

`[FEATURE FLAG: fbr_compliance]`, `[FEATURE FLAG: pra_compliance]`, `[FEATURE FLAG: srb_compliance]`, `[FEATURE FLAG: kpra_compliance]`, `[FEATURE FLAG: bra_compliance]`. All toggleable per client per user decision.

## 10.1 FBR Integration Architecture

### Endpoints (FBR POS Integration v3)

Production base URL: `https://gw.fbr.gov.pk/`. Sandbox base: `https://gw.fbr.gov.pk/imsp/`. Exact URLs are configured per environment via env vars (Part 12.5) because FBR rotates them.

Key endpoints used:
- `POST /imsp/v1/postinvoicedata` — submit a single invoice synchronously, returns FBR invoice number + QR data.
- `POST /imsp/v1/postinvoicedata_sb` — same shape against sandbox.
- `GET  /imsp/v1/posconfig?regno=` — verify POS registration & retrieve allowed transaction types.
- `GET  /imsp/v1/refdata/...` — reference data (province codes, HS codes, document types).
- `POST /imsp/v1/cancelinvoice` — cancel a previously-submitted invoice (used for refunds/voids).
- `POST /imsp/v1/refundinvoice` — partial / full refund linkage.

Authentication: `Authorization: Bearer <FBR_API_KEY>` plus `PCT-Code` header containing the encrypted POS ID.

### Invoice payload schema

Each order generates exactly **one** fiscal invoice document. Schema (TypeScript, derived from FBR's published JSON):

```ts
interface FbrInvoicePayload {
  invoiceType: 'Sale Invoice' | 'Debit Note' | 'Credit Note';
  invoiceDate: string;                // 'YYYY-MM-DD' in PKT
  sellerNTNCNIC: string;
  sellerBusinessName: string;
  sellerProvince: string;             // e.g. 'Punjab'
  sellerAddress: string;
  buyerNTNCNIC?: string;              // optional for B2C
  buyerBusinessName?: string;
  buyerProvince?: string;
  buyerAddress?: string;
  buyerRegistrationType: 'Registered' | 'Unregistered';
  invoiceRefNo: string;               // our PLT- number
  scenarioId?: string;                // FBR scenario taxonomy if applicable
  items: Array<{
    hsCode: string;                   // 8-digit HS code
    productDescription: string;
    rate: string;                     // tax rate string e.g. '17%'
    uoM: string;                      // 'Numbers, pieces, units' for prepared food
    quantity: number;
    totalValues: number;              // gross including tax
    valueSalesExcludingST: number;
    fixedNotifiedValueOrRetailPrice: number;
    salesTaxApplicable: number;
    salesTaxWithheldAtSource: number;
    extraTax: number;
    furtherTax: number;
    sroScheduleNo: string;
    fedPayable: number;
    discount: number;
    saleType: 'Goods at standard rate (default)' | 'Services rendered or provided';
    sroItemSerialNo: string;
  }>;
}
```

Mapping rules (`packages/tax-engine/fbr/payload-builder.ts`):
- `invoiceType`: `Sale Invoice` for new sale, `Credit Note` for `sale_returns`, `Debit Note` for retroactive add-on charges.
- `sellerProvince`: from `outlets.province`.
- `sellerNTNCNIC`: prefer `outlets.ntn_override`; fall back to `clients.ntn`.
- `hsCode`: stored on each `menu_items.fbr_hs_code` (default `2106.9090` for prepared food unless overridden).
- `rate`: from the order's effective `gst_pct`.
- `quantity`: `order_items.qty`.
- `valueSalesExcludingST`: per-item line subtotal pre-tax.
- `salesTaxApplicable`: `valueSalesExcludingST * rate / 100`.
- `discount`: discount amount allocated to this line via per-line proportional spread (consistent with `payments`/`order_discounts`).
- `totalValues`: line subtotal post-tax.
- For B2C orders without buyer NTN: `buyerRegistrationType = 'Unregistered'`, `buyerNTNCNIC` omitted.

### Synchronous submission flow

When an order moves to `paid` AND `client_settings.fbr_enabled = true` AND `outlets.fbr_enabled IS NOT FALSE`:

1. Build payload via `packages/tax-engine/fbr/payload-builder.ts`.
2. Insert `fiscal_invoices` row with `status = 'submitting'`.
3. Insert `fiscal_invoice_queues` row with `status = 'queued'`.
4. **Online path** (cloud reaches FBR): `apps/worker` consumes the BullMQ job immediately (priority 1), calls FBR endpoint with timeout 8s.
   - On 2xx: persist `fbr_invoice_number`, `fbr_qr_data`, `fbr_qr_image_url` (R2-stored PNG), `submitted_at`. Status `submitted`. Push WebSocket event to POS so the receipt re-prints with QR.
   - On 4xx (validation): status `rejected`, store error JSON, alert manager + owner.
   - On 5xx / timeout / network: status `retry_pending`; BullMQ exponential backoff per Part 1.5.
5. **Offline path** (POS offline): order is created locally with `fbr_status = 'pending_local'`. Receipt prints with placeholder "FBR Pending — Invoice will be issued on reconnect." plus a fallback QR encoding `{type:'local', plt:'PLT-...', sha256:'...'}` so an FBR auditor can see the local order ID and verify when reconciliation runs. On sync-push (Part 5), the cloud queues the FBR submission as in step 3.

### Retry strategy

BullMQ `fbr-submission` queue:
- Attempt schedule: 1s, 5s, 30s, 2m, 10m, 30m, 1h, 4h, 12h, 24h. Capped at 10 attempts over 72h.
- After exhaustion: status `requires_manual_review`; alert chain (notification + email + WhatsApp).
- Manual `POST /api/v1/compliance/fbr/queue/:id/retry` re-queues at attempt 0.
- Manual `POST /api/v1/compliance/fbr/queue/:id/abandon` requires owner-PIN + reason; status `abandoned`; logged in audit and counted in compliance gap report.

### Batch flush on reconnect

On cloud-side device reconnect (heartbeat returns), the FBR queue worker scans `fiscal_invoice_queues` for that tenant where `status IN ('queued','retry_pending')` and `next_retry_at <= now()`, ordered by `created_at ASC`, processes in FIFO with concurrency 5 to avoid hammering FBR.

### QR code on receipt

Format per FBR spec: a QR encoding the JSON `{ ntn, invoice_no, invoice_date, total_amount, tax_amount }` (FBR-required keys) **plus** a `signature` field = `HMAC-SHA256(payload, FBR_HMAC_KEY).base64`. Generated by `packages/printer/qr/fbr-qr.ts` using the `qrcode` library at correction level `M`, size 220px, then converted to a 1-bit bitmap and emitted via ESC/POS `GS v 0` raster bit-image command (most thermal printers support up to 384px wide).

Receipt label below QR: "FBR — Invoice #<fbr_invoice_number> | Date: <pkt-date>".

### Compliance dashboard (`/compliance` web)

KPIs (rolling 24h / 7d / 30d):
- Submitted count.
- Success rate %.
- Pending count.
- Rejected count (with top error reasons grouped).
- Retry queue depth.
- Average submission latency.

Actions: Test connection, manual submit (single PLT search), retry-all-pending, export rejected list (CSV).

## 10.2 Provincial Tax Authorities (PRA / SRB / KPRA / BRA / ICT)

### Adapter pattern (`packages/tax-engine/authorities/`)

```ts
export interface TaxAuthorityAdapter {
  readonly code: 'FBR' | 'PRA' | 'SRB' | 'KPRA' | 'BRA' | 'ICT';
  buildPayload(order: PaidOrder, ctx: TaxContext): unknown;
  submit(payload: unknown, creds: AuthorityCreds): Promise<SubmitResult>;
  cancel(invoiceRef: string, creds: AuthorityCreds): Promise<CancelResult>;
  refund(invoiceRef: string, partial: number | null, creds: AuthorityCreds): Promise<RefundResult>;
  buildQrPayload(serverResponse: SubmitResult): { payload: string; signature: string };
  testConnection(creds: AuthorityCreds): Promise<{ ok: boolean; details: string }>;
}
```

Concrete adapters: `FbrAdapter`, `PraAdapter`, `SrbAdapter`, `KpraAdapter`, `BraAdapter`, `IctAdapter`.

A registry maps `outlets.province_tax_authority` (and `outlets.fbr_enabled`) to the active adapter set. An order can require **two** simultaneous submissions (FBR national + provincial). Both succeed = order fully compliant; one fails = `partially_compliant`; both fail → retry pipeline.

### Auto-detection

- `outlets.province` populates `outlets.province_tax_authority` automatically:
  - Punjab → PRA, Sindh → SRB, KPK → KPRA, Balochistan → BRA, Islamabad → ICT (federal-only).
- Override allowed in settings (some businesses register only with FBR).

### Schema additions

```sql
CREATE TABLE tax_authorities (
  code TEXT PRIMARY KEY CHECK (code IN ('FBR','PRA','SRB','KPRA','BRA','ICT')),
  display_name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  default_endpoint TEXT,
  sandbox_endpoint TEXT
);

CREATE TABLE outlet_tax_authorities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  authority_code TEXT NOT NULL REFERENCES tax_authorities(code),
  registration_number TEXT NOT NULL,    -- POS ID / merchant ID with the authority
  encrypted_api_key TEXT NOT NULL,      -- AES-256-GCM (Part 13.1)
  encrypted_api_secret TEXT,
  is_enabled BOOLEAN NOT NULL DEFAULT false,
  use_sandbox BOOLEAN NOT NULL DEFAULT false,
  last_test_at TIMESTAMPTZ,
  last_test_ok BOOLEAN,
  last_test_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (outlet_id, authority_code)
);

CREATE TYPE fiscal_status AS ENUM (
  'pending_local','queued','submitting','submitted','rejected','retry_pending',
  'requires_manual_review','abandoned','cancelled','partially_compliant','compliance_disabled'
);

CREATE TABLE fiscal_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  order_id TEXT NOT NULL,                   -- ULID
  authority_code TEXT NOT NULL REFERENCES tax_authorities(code),
  status fiscal_status NOT NULL DEFAULT 'queued',
  invoice_ref_no TEXT NOT NULL,             -- our PLT- number
  authority_invoice_number TEXT,            -- value returned by authority
  qr_payload TEXT,
  qr_signature TEXT,
  qr_image_url TEXT,
  submitted_at TIMESTAMPTZ,
  authority_response JSONB,
  last_error TEXT,
  retries INT NOT NULL DEFAULT 0,
  next_retry_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (authority_code, invoice_ref_no, outlet_id)
);
CREATE INDEX idx_fiscal_status_retry ON fiscal_invoices(status, next_retry_at) WHERE status IN ('queued','retry_pending');
CREATE INDEX idx_fiscal_order ON fiscal_invoices(order_id);

CREATE TABLE fiscal_invoice_queues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  fiscal_invoice_id UUID NOT NULL REFERENCES fiscal_invoices(id) ON DELETE CASCADE,
  job_id TEXT,                              -- BullMQ job id
  attempt INT NOT NULL DEFAULT 0,
  scheduled_for TIMESTAMPTZ NOT NULL DEFAULT now(),
  picked_up_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  outcome TEXT
);
```

## 10.3 Receipt Structure (FBR-Compliant)

80mm thermal paper, 48 character width (CP437 / Urdu via bitmap).

Layout (line-by-line, top to bottom):

```
          [LOGO BITMAP, optional]
            <Brand Display Name>
           <Outlet Name + City>
      <Outlet Address Line 1>
      <Outlet Address Line 2>
  Phone: ###-#######    Web: ...
--------------------------------------------
NTN:    <ntn>           STRN: <strn>
FBR Inv#:  <fbr_invoice_number>    [if avail]
Provincial Inv#: <pra_no>          [if avail]
--------------------------------------------
Bill #: <bill_no>       PLT: <plt_no>
Date:   <pkt-date 24-hr>
Cashier:<user-display>  Reg:  <reg-name>
Order:  <type>          Table:<table>
[Customer block for delivery]
--------------------------------------------
QTY  ITEM                       AMOUNT
--------------------------------------------
 2   Friend Setter L            1290.00
  (No onion)
 1   Pasta F2                    220.00
 1   Coke 1.5L                   180.00
--------------------------------------------
Subtotal                        1690.00
Discount (10%)                  -169.00
GST (16%)                       243.36
Service Charge (5%)              76.05
--------------------------------------------
TOTAL                          1840.41
--------------------------------------------
Cash Tendered                  2000.00
Change                          159.59
--------------------------------------------
         [FBR QR BITMAP 220x220]
  FBR e-Invoice  |  Verify on FBR portal
--------------------------------------------
     Thank you. Visit again.
     <receipt_footer_text>
     <urdu footer bitmap if configured>
--------------------------------------------
```

### Urdu rendering

Because most BIXOLON/Epson/POS-P80 thermal printers cannot render Nastaliq fonts directly, we **pre-rasterize Urdu strings to PNG strips** at build time using `node-canvas` with the bundled `Noto Nastaliq Urdu` font. Three strips are pre-rendered for the receipt template (header, thank-you, footer). The brand can upload custom Urdu strips via the receipt template editor; preview is generated server-side and stored in R2.

ESC/POS commands used:
- `ESC @` reset.
- `ESC ! 0x30` double-height + double-width for totals.
- `GS v 0` raster bit-image for QR and Urdu strips.
- `GS V 0` paper cut.

Template engine: Handlebars; helpers `{{money n}}`, `{{pad n 32}}`, `{{urdu key}}`, `{{qr fbr}}` (returns ESC/POS command sequence).

## 10.4 Compliance Toggle Behavior

- **`fbr_compliance` OFF**:
  - No FBR API calls; no FBR invoice number; no FBR QR.
  - `fiscal_invoices.status = 'compliance_disabled'` is **not** inserted (we simply skip).
  - Receipt omits the FBR block entirely.
- **Re-enabled later**:
  - We do **NOT** retroactively submit historical orders.
  - The Compliance Gap Report (Part 14) shows the off window with order count and total revenue, exportable for the auditor.
  - A one-line audit log entry is created on enable/disable (`compliance.enabled`/`compliance.disabled`) including who and when.
- Same logic per provincial flag.

---

# PART 11 — INVENTORY & RECIPE SYSTEM

`[FEATURE FLAG: inventory]` (default ON per user decision: "Full inventory with recipe deduction from day one").

## 11.1 Inventory Deduction Flow

### Trigger

Deduction fires when an order transitions to `paid` (NOT at order creation) so that voided/abandoned tickets do not move stock. For `dine_in` flows where kitchen prep starts before payment, an optional `deduct_at_kitchen_print` feature flag is provided and configurable in settings; the default is `paid`.

For refunds and sale returns, deductions are **reversed** symmetrically (a positive movement is created, marked `kind='reversal'`).

### State machine for `inventory_movements`

```
             +-------- planned --------+
             |                         |
  consumed <--+                         +--> reversed (on refund/return)
             ^                         ^
             |                         |
            order.paid               order.refunded
```

### Pipeline (`packages/recipe-engine/deduction-pipeline.ts`)

When an order is paid, a BullMQ job `inventory-deduction` is enqueued with `{ order_id, occurred_at_hlc }`. Worker runs, in one transaction:

1. Load the order with items, modifiers, variants, **and the menu_version_id** the order was created against (Part 6.4).
2. For each `order_items` row:
   a. Resolve recipe(s) for `(menu_item_id, variant_id, menu_version_id)`. If `combo_meal`, recursively expand into component items.
   b. For each `recipe_ingredients` row: compute `gross_quantity = base_quantity * order_item.qty * (1 + waste_factor_pct/100)`.
   c. Apply unit conversion to the inventory item's stocking unit (g ↔ kg, ml ↔ litre, pcs unchanged).
   d. Apply modifiers' incremental recipes (`modifiers.recipe_id`): same flow.
3. Determine consumption strategy:
   - **FIFO batch tracking enabled**: pull from `ingredient_batches` ordered by `received_at ASC` until quantity satisfied, recording per-batch deductions in `inventory_batch_movements` (cost preserved per batch).
   - **Weighted-average mode**: deduct directly from `inventory_items.current_stock` and use the rolling weighted-average cost stored in `inventory_items.wavg_cost_per_unit`.
4. Insert one `inventory_movements` row per ingredient with `kind='consumed'`, `direction='out'`, `qty`, `cost_at_movement`, `source_order_id`.
5. Update `inventory_items.current_stock` (atomic decrement).
6. If any ingredient's `current_stock <= reorder_point` AND no recent low-stock notification (24h window), enqueue `low-stock-alert`.

### Offline behavior

POS device computes deductions **locally** and writes `inventory_movements_local` rows when an order is marked paid offline. On sync push, server re-validates: it does NOT trust the device's computed quantities; it re-runs the pipeline from the order data and, if results match, accepts; if they differ (e.g., recipe changed since the device's menu version), the server's authoritative result wins and a `conflict_logs` row is written. Stock is the **sum of deltas** (never overwrite), so multiple devices' deductions compose correctly.

## 11.2 Recipe System

### Multi-level recipes

- `menu_items.recipe_id` (per item) and `item_variants.recipe_id` (per variant) point to a `recipes` row.
- `combo_meals.id` resolves to its component `combo_items` (each linked to a `menu_item_id` + optional `variant_id`); deduction recurses into each component's recipe.
- `modifiers.recipe_id` adds to the deduction (e.g., extra cheese).
- Recipes are versioned implicitly via `menu_versions`: when a menu version is published, the `recipes` and `recipe_ingredients` referenced are snapshotted into `menu_version_recipes` so historical orders deduct correctly.

### Variant-specific recipes

Each variant size (S/M/L/XL) has its own `recipes.id`. The dashboard menu builder lets the user clone a recipe to a sister variant and adjust per-ingredient qty.

### Yield-based recipes

When `recipes.yield_quantity > 1` (e.g., a dough batch yielding 8 pizzas), per-order deduction = `recipe_ingredients.base_qty * order_item.qty / yield_quantity`. For yield-based stock-down with batch-prep workflow, an explicit "Prep batch" UI lets store staff pre-deduct the batch into a finished-goods inventory item; subsequent sales then deduct against the finished-goods stock. Both flows are supported via a `recipes.consumption_mode` enum (`per_order`, `prep_batch`).

### Unit conversion

Canonical units: `g`, `kg`, `ml`, `litre`, `pcs`, `dozen`. Conversion table in `packages/recipe-engine/units.ts`:

```ts
const CONVERSIONS: Record<string, Record<string, number>> = {
  kg:    { g: 1000 },
  litre: { ml: 1000 },
  dozen: { pcs: 12 },
};
```

Ingredients that need bespoke conversions (e.g., "1 cup flour = 120 g") store a `density_grams_per_ml` or per-ingredient override on `inventory_items.custom_conversions JSONB`.

## 11.3 Stock Valuation

- **Default: FIFO** with batch tracking. Each goods receipt creates `ingredient_batches` with `unit_cost`, `qty_received`, `qty_remaining`, `received_at`. Consumption deducts oldest batch first.
- **Alternative: Weighted Average** (toggled in settings). On goods receipt: `wavg = (current_stock * current_wavg + qty_received * unit_cost) / (current_stock + qty_received)`. Consumption uses `wavg`.
- **COGS calculation per period**: sum of `inventory_movements.cost_at_movement` where `kind='consumed'` and `occurred_at` in range (less reversals).
- **Gross margin per item**: `(sum(order_items.unit_price * qty) - sum(inventory_movements.cost_at_movement)) / sum(order_items.unit_price * qty)`.

## 11.4 Supplier Management

### Purchase order lifecycle

```
Draft -> Sent -> (Partially Received <-> Received) -> Closed
   \                                                      ^
    +-----------------> Cancelled <-----------------------+
```

State transitions:
- `Draft → Sent`: cashier locks PO; emails/WhatsApp's vendor (if `whatsapp_notifications` on).
- `Sent → Partially Received`: any partial receipt event creates `goods_receipts` rows linking to PO items; remaining qty stays open.
- `Partially Received → Received`: when all line items reach received qty.
- Any state → `Cancelled` requires manager PIN.

### Vendor ledger

Running balance computed live. `vendor_ledger_entries` rows for: PO posting (debit), payment (credit), credit note (credit). Balance shown in dashboard with color (red if vendor owes → us, black if we owe vendor).

### Vendor payment matching (FIFO)

When a `vendor_payments` row is recorded, allocate against oldest unsettled PO posting first; partial settlement allowed; allocation rows in `vendor_payment_allocations`. Previous balance carry-forward is automatic.

### Supplier stalls

`supplier_stalls` represents physical stalls within a vendor (matches Pizza Planet baseline "Add Stalls" module). PO line items can specify a `stall_id` for traceability.

### Schema (key tables)

```sql
CREATE TYPE inventory_kind AS ENUM ('raw_ingredient','prepared_intermediate','finished_good','non_food','consumable');

CREATE TABLE inventory_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  outlet_id UUID REFERENCES outlets(id) ON DELETE RESTRICT,   -- NULL for tenant-wide masters
  sku TEXT,
  display_name TEXT NOT NULL,
  display_name_ur TEXT,
  kind inventory_kind NOT NULL DEFAULT 'raw_ingredient',
  base_unit TEXT NOT NULL,
  stocking_unit TEXT NOT NULL,
  conversion_to_base NUMERIC(14,6) NOT NULL DEFAULT 1,
  current_stock NUMERIC(14,4) NOT NULL DEFAULT 0,
  reorder_point NUMERIC(14,4) NOT NULL DEFAULT 0,
  reorder_qty NUMERIC(14,4),
  is_batch_tracked BOOLEAN NOT NULL DEFAULT true,
  costing_method TEXT NOT NULL DEFAULT 'fifo' CHECK (costing_method IN ('fifo','wavg')),
  wavg_cost_per_base_unit NUMERIC(14,4) NOT NULL DEFAULT 0,
  fbr_hs_code TEXT,
  custom_conversions JSONB NOT NULL DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_inv_items_outlet ON inventory_items(tenant_id, outlet_id, is_active);

CREATE TABLE ingredient_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  inventory_item_id UUID NOT NULL REFERENCES inventory_items(id) ON DELETE RESTRICT,
  outlet_id UUID NOT NULL,
  batch_no TEXT,
  received_at TIMESTAMPTZ NOT NULL,
  expiry_date DATE,
  qty_received NUMERIC(14,4) NOT NULL,
  qty_remaining NUMERIC(14,4) NOT NULL,
  unit_cost NUMERIC(14,4) NOT NULL,
  source_purchase_order_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_batches_item_fifo ON ingredient_batches(inventory_item_id, received_at) WHERE qty_remaining > 0;

CREATE TYPE recipe_consumption_mode AS ENUM ('per_order','prep_batch');

CREATE TABLE recipes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  display_name TEXT NOT NULL,
  yield_quantity NUMERIC(14,4) NOT NULL DEFAULT 1,
  consumption_mode recipe_consumption_mode NOT NULL DEFAULT 'per_order',
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE recipe_ingredients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  recipe_id UUID NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  inventory_item_id UUID NOT NULL REFERENCES inventory_items(id) ON DELETE RESTRICT,
  base_qty NUMERIC(14,4) NOT NULL,
  unit TEXT NOT NULL,
  waste_factor_pct NUMERIC(5,2) NOT NULL DEFAULT 0,
  is_optional BOOLEAN NOT NULL DEFAULT false,
  notes TEXT
);
CREATE INDEX idx_recipe_ing_recipe ON recipe_ingredients(recipe_id);

CREATE TYPE inventory_movement_kind AS ENUM (
  'opening_stock','receipt','consumed','adjustment','waste','transfer_in','transfer_out',
  'sale_raw','reversal','recount'
);

CREATE TABLE inventory_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  inventory_item_id UUID NOT NULL,
  ingredient_batch_id UUID,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  kind inventory_movement_kind NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('in','out')),
  qty NUMERIC(14,4) NOT NULL CHECK (qty >= 0),
  cost_at_movement NUMERIC(14,4),
  source_order_id TEXT,
  source_doc_type TEXT,
  source_doc_id UUID,
  reason TEXT,
  recorded_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_inv_move_item_time ON inventory_movements(inventory_item_id, occurred_at);
CREATE INDEX idx_inv_move_order ON inventory_movements(source_order_id);

CREATE TABLE suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  name TEXT NOT NULL,
  ntn TEXT,
  cnic TEXT,
  contact_person TEXT,
  contact_phone TEXT,
  contact_email CITEXT,
  address TEXT,
  payment_terms_days INT NOT NULL DEFAULT 30,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE supplier_stalls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  supplier_id UUID NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  location TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true
);

CREATE TYPE po_status AS ENUM ('draft','sent','partially_received','received','closed','cancelled');

CREATE TABLE purchase_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  supplier_id UUID NOT NULL,
  po_number TEXT NOT NULL,
  status po_status NOT NULL DEFAULT 'draft',
  ordered_at TIMESTAMPTZ,
  expected_at TIMESTAMPTZ,
  subtotal_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  tax_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (outlet_id, po_number)
);

CREATE TABLE purchase_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  purchase_order_id UUID NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
  inventory_item_id UUID NOT NULL,
  stall_id UUID REFERENCES supplier_stalls(id),
  qty_ordered NUMERIC(14,4) NOT NULL,
  qty_received NUMERIC(14,4) NOT NULL DEFAULT 0,
  unit_cost NUMERIC(14,4) NOT NULL,
  line_total_pkr NUMERIC(14,2) NOT NULL
);

CREATE TABLE vendor_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  supplier_id UUID NOT NULL,
  amount_pkr NUMERIC(14,2) NOT NULL,
  paid_at TIMESTAMPTZ NOT NULL,
  method TEXT NOT NULL,
  reference TEXT,
  notes TEXT,
  recorded_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE vendor_payment_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  vendor_payment_id UUID NOT NULL REFERENCES vendor_payments(id) ON DELETE CASCADE,
  purchase_order_id UUID,
  amount_pkr NUMERIC(14,2) NOT NULL
);

CREATE TABLE vendor_ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  supplier_id UUID NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL,
  ref_type TEXT NOT NULL,            -- 'purchase_order','payment','credit_note','adjustment'
  ref_id UUID NOT NULL,
  debit_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  credit_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  running_balance_pkr NUMERIC(14,2) NOT NULL,
  notes TEXT
);
CREATE INDEX idx_vendor_ledger_supplier_time ON vendor_ledger_entries(supplier_id, occurred_at);

CREATE TABLE stock_issues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  to_destination TEXT NOT NULL,      -- 'kitchen','catering_event','other_outlet','staff_meal'
  reason TEXT,
  recorded_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE stock_issue_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  stock_issue_id UUID NOT NULL REFERENCES stock_issues(id) ON DELETE CASCADE,
  inventory_item_id UUID NOT NULL,
  qty NUMERIC(14,4) NOT NULL
);

CREATE TABLE stock_returns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  returned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  from_origin TEXT NOT NULL,
  reason TEXT,
  recorded_by UUID
);
CREATE TABLE stock_return_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  stock_return_id UUID NOT NULL REFERENCES stock_returns(id) ON DELETE CASCADE,
  inventory_item_id UUID NOT NULL,
  qty NUMERIC(14,4) NOT NULL
);

CREATE TABLE stock_adjustments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  inventory_item_id UUID NOT NULL,
  qty_delta NUMERIC(14,4) NOT NULL,
  reason_code TEXT NOT NULL,
  reason_notes TEXT,
  recorded_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE waste_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  inventory_item_id UUID NOT NULL,
  qty NUMERIC(14,4) NOT NULL,
  reason_code TEXT NOT NULL,         -- 'expired','damaged','prep_loss','spillage','other'
  notes TEXT,
  recorded_by UUID,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE raw_material_sales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  inventory_item_id UUID NOT NULL,
  buyer_name TEXT,
  qty NUMERIC(14,4) NOT NULL,
  unit_price_pkr NUMERIC(14,4) NOT NULL,
  total_pkr NUMERIC(14,2) NOT NULL,
  payment_method TEXT,
  recorded_by UUID,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

---

# PART 12 — DELIVERY INTEGRATION

`[FEATURE FLAG: delivery]` master flag, plus per-platform sub-flags `foodpanda`, `careem`, `cheetay`, `own_fleet`. All toggleable per client per user decision; all keys live in `.env`.

## 12.1 Own Fleet

### Order dispatch flow

1. Order is paid (or marked `ready_for_delivery` if pay-on-delivery).
2. Dispatcher dashboard receives `order:ready_for_dispatch` WebSocket event.
3. Dispatcher selects rider from active list and clicks Dispatch.
4. `POST /api/v1/delivery/orders/:order_id/dispatch` → inserts `delivery_orders` row, status `assigned`.
5. Rider is notified via SMS or WhatsApp (template configurable).
6. Rider statuses (driven by rider mobile interface): `picked_up`, `en_route`, `delivered`, `failed`.
7. On `delivered` for COD: dispatcher reconciles cash via `rider_cod_reconciliations` at end of shift.

### Rider interface

A **PWA** at `https://rider.posplatform.pk/` (not a native app at MVP) installable on Android. Why PWA: zero install friction, cheap to update, no store approval. Single-screen UI: list of assigned orders, one-tap status update, signature capture canvas, photo capture for proof of delivery. Auth: magic-link via SMS, valid 12h.

### COD reconciliation

At shift end, rider returns to the outlet. Dispatcher opens reconciliation page:
- Lists all `delivered` COD orders for that rider on that business day.
- Sums expected cash.
- Counted cash input → variance computed.
- Variance > tenant threshold requires manager PIN + reason.
- On confirm: a `cash_book_entries` row (`kind='order_payment'`, source=COD batch) is created, `rider_cod_reconciliations` finalized.

### Delivery fee handling

Follows the Pizza Planet baseline: delivery fee can be added either as a **product line item** (a special `Delivery Charges` menu item; default behavior) or as a **system field** (configurable via `client_settings.delivery_fee_as_system_field`). If system field, the receipt and reports break it out separately and FBR payload taxes it accordingly (treated as a separate service line with HS code per FBR catalog).

## 12.2 Foodpanda Integration `[FEATURE FLAG: foodpanda]`

### Webhook receiver

```
POST /api/v1/webhooks/foodpanda
Headers: X-Foodpanda-Signature: <hmac_sha256>
Body: {
  event: 'order.created'|'order.cancelled'|'order.updated'|'order.completed',
  order: { id, ref_no, restaurant_id, items: [...], customer: {...}, total, ... },
  occurred_at: ISO8601
}
```

Processing:
1. Verify HMAC: `hmac_sha256(body, FOODPANDA_WEBHOOK_SECRET).hex == header`.
2. Look up the outlet by `restaurant_id` mapping in `third_party_platform_configs`.
3. Idempotency check: `(platform='foodpanda', external_order_id=order.id)` already present → return 200 OK with no-op.
4. For `order.created`:
   - Map line items via `third_party_item_mappings` (Foodpanda menu item id → our `menu_items.id` + `variant_id`).
   - Create our `orders` row with `order_type='delivery'`, `platform='foodpanda'`, `external_order_id`, `external_ref_no`.
   - `platform_pricing='foodpanda'` so `product_platform_prices` apply.
   - Insert `third_party_webhook_logs` row.
   - If `auto_accept = true` for the outlet, immediately move to `accepted`; else manager approves on POS via a notification card.
5. For `order.cancelled`: set `orders.status='cancelled'`, reason `third_party_cancelled`. Reverse any kitchen tickets if not yet bumped (with manager confirmation).
6. For `order.updated`: only if order is still in `accepted` and not in kitchen; otherwise rejected back to platform.
7. Always respond 200 within 3s, otherwise process asynchronously after a fast initial 202 response (the webhook contract requires fast acks).

### Outbound (status callbacks)

Foodpanda expects status callbacks. Our worker emits them on:
- `order:accepted` → `POST <FOODPANDA_API_BASE>/v1/orders/:id/accept`.
- `order:ready` → `POST .../ready`.
- `order:picked_up` → `POST .../picked_up`.
- `order:cancelled_by_us` → `POST .../cancel` with reason.

Each call signed with `Authorization: Bearer <FOODPANDA_API_KEY>`. Retries via BullMQ.

### Commission tracking

A `third_party_commissions` config row stores % per outlet. Each Foodpanda order computes `commission_pkr` and stores it on the `orders` row for reporting. Weekly settlement is reconciled via a CSV upload from Foodpanda's portal in the dashboard's reconciliation page — we do not currently scrape Foodpanda's billing API (their partner API does not expose it cleanly at MVP scope).

## 12.3 Careem Integration `[FEATURE FLAG: careem]`

Same structure as Foodpanda. Differences:
- Webhook path: `/api/v1/webhooks/careem`.
- Header: `X-Careem-Signature`.
- Auth: OAuth 2 client credentials. Tokens cached in Redis (TTL = expires_in - 60s). Refresh on 401.
- Status events use Careem's vocabulary: `accepted`, `food_ready`, `picked_up`, `delivered`, `cancelled`. Mapped in `packages/integrations/careem/status-mapper.ts`.

## 12.4 Cheetay Integration `[FEATURE FLAG: cheetay]`

Same structure. Differences:
- Webhook path: `/api/v1/webhooks/cheetay`.
- Header: `X-Cheetay-Sig` (HMAC-SHA512).
- API surface is REST + JSON; rate limit 60/min per partner.
- Cheetay returns commission rate inline on the order webhook payload.

### Schema additions for delivery domain

```sql
CREATE TYPE delivery_status AS ENUM (
  'pending','assigned','accepted_by_rider','picked_up','en_route','delivered','failed','cancelled'
);

CREATE TYPE third_party_platform AS ENUM ('own_fleet','foodpanda','careem','cheetay','other');

CREATE TABLE delivery_zones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  name TEXT NOT NULL,
  polygon_geojson JSONB NOT NULL,
  base_fee_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  per_km_fee_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  estimated_minutes INT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE riders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  user_id UUID REFERENCES users(id),                  -- optional link if rider has a system user
  display_name TEXT NOT NULL,
  cnic TEXT,
  phone TEXT NOT NULL,
  vehicle_plate TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  is_blocked BOOLEAN NOT NULL DEFAULT false,
  block_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE dispatchers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  user_id UUID NOT NULL REFERENCES users(id),
  is_active BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE delivery_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  order_id TEXT NOT NULL,                              -- our orders.id (ULID)
  platform third_party_platform NOT NULL DEFAULT 'own_fleet',
  external_order_id TEXT,
  external_ref_no TEXT,
  rider_id UUID REFERENCES riders(id),
  dispatcher_id UUID REFERENCES dispatchers(id),
  zone_id UUID REFERENCES delivery_zones(id),
  status delivery_status NOT NULL DEFAULT 'pending',
  customer_name TEXT,
  customer_phone TEXT,
  delivery_address TEXT,
  geo_lat NUMERIC(9,6),
  geo_lng NUMERIC(9,6),
  fee_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  cod_pkr NUMERIC(14,2) NOT NULL DEFAULT 0,
  commission_pct NUMERIC(5,2),
  commission_pkr NUMERIC(14,2),
  assigned_at TIMESTAMPTZ,
  picked_up_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  cancel_reason TEXT,
  proof_signature_url TEXT,
  proof_photo_url TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (platform, external_order_id) WHERE external_order_id IS NOT NULL
);
CREATE INDEX idx_delivery_orders_status ON delivery_orders(outlet_id, status);
CREATE INDEX idx_delivery_orders_rider ON delivery_orders(rider_id, status);

CREATE TABLE third_party_platform_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  platform third_party_platform NOT NULL,
  external_outlet_id TEXT NOT NULL,                    -- foodpanda's restaurant_id
  is_enabled BOOLEAN NOT NULL DEFAULT false,
  auto_accept BOOLEAN NOT NULL DEFAULT false,
  default_prep_minutes INT NOT NULL DEFAULT 20,
  commission_pct NUMERIC(5,2),
  encrypted_api_key TEXT,
  encrypted_api_secret TEXT,
  encrypted_webhook_secret TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (outlet_id, platform)
);

CREATE TABLE third_party_item_mappings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  platform third_party_platform NOT NULL,
  external_item_id TEXT NOT NULL,
  external_variant_id TEXT,
  menu_item_id UUID NOT NULL REFERENCES menu_items(id) ON DELETE RESTRICT,
  variant_id UUID REFERENCES item_variants(id),
  UNIQUE (outlet_id, platform, external_item_id, external_variant_id)
);

CREATE TABLE third_party_webhook_logs (
  id BIGSERIAL PRIMARY KEY,
  tenant_id UUID,
  outlet_id UUID,
  platform third_party_platform NOT NULL,
  event TEXT NOT NULL,
  signature_valid BOOLEAN NOT NULL,
  external_order_id TEXT,
  http_status_returned SMALLINT,
  payload JSONB NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at TIMESTAMPTZ,
  error TEXT
);
CREATE INDEX idx_3p_webhooks_recent ON third_party_webhook_logs(platform, received_at DESC);

CREATE TABLE rider_cod_reconciliations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  outlet_id UUID NOT NULL,
  business_day_id UUID NOT NULL,
  rider_id UUID NOT NULL,
  expected_cash_pkr NUMERIC(14,2) NOT NULL,
  counted_cash_pkr NUMERIC(14,2) NOT NULL,
  variance_pkr NUMERIC(14,2) NOT NULL,
  variance_reason TEXT,
  reconciled_by UUID,
  reconciled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  status TEXT NOT NULL CHECK (status IN ('pending','reconciled','escalated'))
);
```

## 12.5 Environment Configuration File

Check in as `.env.example`. Production secrets injected via Doppler (Part 1.8). Every variable documented with purpose and example shape (no real secrets).

```ini
# =============================================================
# CORE
# =============================================================
NODE_ENV=production                              # development|staging|production
APP_BASE_URL=https://app.posplatform.pk
API_BASE_URL=https://api.posplatform.pk
SUPERADMIN_API_BASE_URL=https://admin.posplatform.pk
UPDATES_BASE_URL=https://updates.posplatform.pk

# =============================================================
# DATABASE
# =============================================================
DATABASE_URL=postgres://pos_app:***@db.internal:5432/pos
DATABASE_DIRECT_URL=postgres://pos_migrate:***@db.internal:5432/pos
DATABASE_REPLICA_URL=postgres://pos_readonly:***@db-replica.internal:5432/pos
DATABASE_SSL_MODE=require
PGBOUNCER_URL=postgres://pos_app:***@pgbouncer:6432/pos

LOCAL_SQLITE_DIRECTORY=%APPDATA%/PosPlatform     # used by pos-desktop only
SQLCIPHER_PEPPER=***                              # 64-byte hex; baked into desktop build

# =============================================================
# REDIS
# =============================================================
REDIS_URL=redis://:***@redis.internal:6379/0
REDIS_TLS=false
BULLMQ_PREFIX=pos

# =============================================================
# JWT / AUTH
# =============================================================
JWT_ACCESS_PRIVATE_KEY_BASE64=***                 # RS256 private key
JWT_ACCESS_PUBLIC_KEY_BASE64=***                  # RS256 public key (also served via JWKS)
JWT_REFRESH_SECRET=***
JWT_SUPERADMIN_PRIVATE_KEY_BASE64=***
JWT_SUPERADMIN_PUBLIC_KEY_BASE64=***
JWT_ACCESS_TTL_SECONDS=86400                      # 24h dashboard
JWT_REFRESH_TTL_SECONDS=2592000                   # 30d
JWT_POS_TTL_SECONDS=43200                         # 12h POS
JWT_SUPERADMIN_TTL_SECONDS=900                    # 15m
BCRYPT_COST=12
PIN_BCRYPT_COST=10
LICENSE_HMAC_SECRET=***
DEVICE_KEY_PEPPER=***

SUPERADMIN_IP_ALLOWLIST=203.0.113.10/32,198.51.100.0/24

# =============================================================
# CRYPTO (data at rest)
# =============================================================
FIELD_ENC_KEY_BASE64=***                          # 32 bytes; AES-256-GCM for phone, NTN, API keys
FIELD_ENC_KEY_ID=v1                               # rotation id

# =============================================================
# OBJECT STORAGE (Cloudflare R2)
# =============================================================
R2_ACCOUNT_ID=***
R2_ACCESS_KEY_ID=***
R2_SECRET_ACCESS_KEY=***
R2_REGION=auto
R2_ENDPOINT=https://<account>.r2.cloudflarestorage.com
R2_BUCKET_RECEIPTS=pos-receipts
R2_BUCKET_MENU_IMAGES=pos-menu-images
R2_BUCKET_BACKUPS=pos-backups
R2_BUCKET_EXPORTS=pos-exports
R2_PUBLIC_HOST=cdn.posplatform.pk

# =============================================================
# OBSERVABILITY
# =============================================================
SENTRY_DSN_API=***
SENTRY_DSN_WEB=***
SENTRY_DSN_DESKTOP=***
SENTRY_DSN_MOBILE=***
SENTRY_ENVIRONMENT=production
SENTRY_TRACES_SAMPLE_RATE=0.1
LOKI_URL=http://loki:3100
PROMETHEUS_METRICS_PORT=9464
BETTERSTACK_HEARTBEAT_URL=https://uptime.betterstack.com/api/v1/heartbeat/***

# =============================================================
# FBR (federal)
# =============================================================
FBR_API_BASE_URL=https://gw.fbr.gov.pk
FBR_SANDBOX_BASE_URL=https://gw.fbr.gov.pk/imsp
FBR_USE_SANDBOX=false
FBR_DEFAULT_TIMEOUT_MS=8000
FBR_QR_HMAC_KEY=***                               # for our local QR signing fallback

# Per-client FBR creds are stored encrypted in outlet_tax_authorities;
# these env entries are a *fallback* for legacy single-client deployments only.
FBR_FALLBACK_API_KEY=
FBR_FALLBACK_POS_ID=

# =============================================================
# PROVINCIAL TAX AUTHORITIES
# =============================================================
PRA_API_BASE_URL=https://e.pra.punjab.gov.pk/api
SRB_API_BASE_URL=https://e.srb.gos.pk/api
KPRA_API_BASE_URL=https://api.kpra.kp.gov.pk
BRA_API_BASE_URL=https://api.bra.gob.pk
PROVINCIAL_DEFAULT_TIMEOUT_MS=8000

# =============================================================
# PAYMENTS
# =============================================================
JAZZCASH_API_BASE_URL=https://payments.jazzcash.com.pk
JAZZCASH_MERCHANT_ID=
JAZZCASH_PASSWORD=
JAZZCASH_INTEGRITY_SALT=
JAZZCASH_RETURN_URL=https://api.posplatform.pk/api/v1/webhooks/jazzcash

EASYPAISA_API_BASE_URL=https://easypay.easypaisa.com.pk
EASYPAISA_STORE_ID=
EASYPAISA_HASH_KEY=
EASYPAISA_API_KEY=

SADAPAY_API_BASE_URL=https://api.sadapay.pk
SADAPAY_CLIENT_ID=
SADAPAY_CLIENT_SECRET=
SADAPAY_WEBHOOK_SECRET=

RAAST_API_BASE_URL=https://raast.sbp.org.pk
RAAST_PARTICIPANT_ID=
RAAST_API_KEY=

# =============================================================
# DELIVERY PARTNERS
# =============================================================
FOODPANDA_API_BASE_URL=https://integration.foodpanda.com
FOODPANDA_API_KEY=
FOODPANDA_PARTNER_ID=
FOODPANDA_WEBHOOK_SECRET=

CAREEM_API_BASE_URL=https://api.careem.com
CAREEM_OAUTH_TOKEN_URL=https://identity.careem.com/oauth/token
CAREEM_CLIENT_ID=
CAREEM_CLIENT_SECRET=
CAREEM_WEBHOOK_SECRET=

CHEETAY_API_BASE_URL=https://api.cheetay.com
CHEETAY_API_KEY=
CHEETAY_WEBHOOK_SECRET=

# =============================================================
# COMMUNICATIONS
# =============================================================
META_WHATSAPP_ACCESS_TOKEN=
META_WHATSAPP_PHONE_NUMBER_ID=
META_WHATSAPP_BUSINESS_ACCOUNT_ID=
META_WHATSAPP_WEBHOOK_VERIFY_TOKEN=
META_WHATSAPP_APP_SECRET=

SMS_PROVIDER=jazzcash_sms                         # jazzcash_sms|telenor_bsms|infobip
SMS_API_KEY=
SMS_SENDER_ID=POSPLATFORM

EMAIL_PROVIDER=resend                             # resend|sendgrid
EMAIL_API_KEY=
EMAIL_FROM_ADDRESS=no-reply@posplatform.pk
EMAIL_REPLY_TO=support@posplatform.pk

EXPO_PUSH_ACCESS_TOKEN=                          # for sending mobile pushes

# =============================================================
# SECRETS MANAGEMENT (production)
# =============================================================
DOPPLER_TOKEN=                                    # injected by docker entrypoint

# =============================================================
# RATE LIMITING
# =============================================================
RATE_LIMIT_AUTH_PER_MIN=5
RATE_LIMIT_WRITE_PER_MIN=30
RATE_LIMIT_READ_PER_MIN=100

# =============================================================
# TIME / LOCALE
# =============================================================
DEFAULT_TIMEZONE=Asia/Karachi
DEFAULT_LOCALE=en-PK

# =============================================================
# FEATURE BOOTSTRAP
# =============================================================
FEATURE_FLAG_DEFAULTS_PATH=./packages/feature-flags/defaults.json

# =============================================================
# MISC
# =============================================================
WEBSOCKET_PATH=/ws
WEBSOCKET_PING_INTERVAL_MS=25000
HEARTBEAT_INTERVAL_SECONDS=60
BRANCH_OFFLINE_THRESHOLD_MINUTES=5
BRANCH_OFFLINE_SUPERADMIN_ALERT_MINUTES=10
FBR_RETRY_MAX_ATTEMPTS=10
FBR_RETRY_TOTAL_HOURS=72
```

### Settings UI mirror

The dashboard's Settings → Delivery and Settings → Payments tabs let the client paste their own platform credentials per outlet (stored encrypted in `third_party_platform_configs.encrypted_*`, `outlet_tax_authorities.encrypted_*`). Env-level keys above are **system defaults** used only when a tenant has not set their own. Per the user decision: "all the system variables live there [.env] so that later i can add the values" — fully respected.

---

# PART 13 — SECURITY ARCHITECTURE

## 13.1 Encryption

### Passwords and PINs

- **Passwords** (web dashboard, super admin): bcrypt with cost factor **12** (~250 ms on a 4-vCPU box). Pepper appended to the plaintext before hashing, stored in `BCRYPT_PEPPER` env var (rotation requires re-hash on next login).
- **PINs** (POS users): bcrypt with cost **10** (~60 ms). Lockout after 5 consecutive failures: `users.pin_locked_until = now() + tenant.pin_lockout_minutes`. Counter reset on success or after the lockout window expires.
- **Verification**: always `crypto.timingSafeEqual` after bcrypt compare — never short-circuit on length or prefix.
- **Pepper rotation**: stored as `{key_id, value}` pairs; hashes record the `key_id` used; on login, if hash uses an old key_id, re-hash with the new one and update.

### Field-level encryption

A single helper `packages/auth/crypto.ts` exposes `encryptField(plaintext, aad)` and `decryptField(ciphertext, aad)`:
- Algorithm: AES-256-GCM.
- Key: 32 bytes from `FIELD_ENC_KEY_BASE64`, identified by `FIELD_ENC_KEY_ID`.
- Output format: `<key_id>:<iv_base64>:<tag_base64>:<ciphertext_base64>`.
- AAD: a stable string per field (e.g., `customers.phone:<customer_id>`) so a swapped ciphertext is detected.

Fields encrypted at rest:
- `customers.phone`, `customers.cnic`, `delivery_orders.customer_phone`, `delivery_orders.customer_address` (PII).
- `outlet_tax_authorities.encrypted_api_key`, `encrypted_api_secret`.
- `third_party_platform_configs.encrypted_api_key`, `encrypted_api_secret`, `encrypted_webhook_secret`.
- `superadmin_users.totp_secret`.
- `clients.ntn`, `clients.strn` are NOT encrypted (printed on every receipt; encryption gives no real benefit and breaks reporting indexes).
- Decryption only happens in API memory; values never logged. A logger sanitizer (`packages/logger/redact.ts`) drops fields with names matching `/(pin|password|api_key|secret|token|cnic|phone|address|totp)/i`.

### Local SQLite encryption (POS)

- SQLCipher v4 default profile: AES-256-CBC, PBKDF2-HMAC-SHA512, 256k iterations, 4096-byte pages, HMAC-SHA512 page MAC.
- Key derivation: see Part 5.1.
- Re-key triggered on license-key rotation: app issues `PRAGMA rekey = 'new'` inside a single transaction with a backup taken first.

### TLS

- All public endpoints: TLS 1.3 only, TLS 1.2 disabled. Strong ciphers (ChaCha20-Poly1305, AES-256-GCM, AES-128-GCM).
- HSTS `max-age=31536000; includeSubDomains; preload` for `posplatform.pk` and subdomains.
- **Certificate pinning** in the Electron POS app: SPKI hash of the production leaf and the next-rotation leaf compiled into the app; mismatch refuses sync (logged + alerted). Pinning is **not** used in browser dashboards (impractical with corporate proxies) — we rely on HSTS + Cloudflare.
- Database connections use `sslmode=require` with the CA bundle pinned in the API container.

## 13.2 API Security

### Rate limiting (Redis sliding-window)

- Per-IP: 100/min reads, 30/min writes, 5/min on `/auth/*`.
- Per-user (after auth): same caps but tracked by `user_id`.
- Per-tenant: aggregate cap of 1000/min to prevent one tenant DOS-ing the box.
- Global hard cap on `/api/v1/sync/push`: 60/min/device.
- Returns `429` with `Retry-After` header.
- Implementation: `@fastify/rate-limit` with custom Redis-backed key generator returning `${scope}:${id}`.

### Input validation

- Every endpoint has a Zod schema in `@pos/validators`. Fastify rejects invalid bodies before handler runs.
- Maximum request size: 10 MB (sync push batches). Default 1 MB elsewhere.
- Strict JSON only: `Content-Type` check; reject `text/plain` smuggling.
- Strings sanitized: no NULL bytes, no Unicode bidi overrides (`\u202E`), max length per field.

### SQL injection prevention

- Drizzle ORM uses parameterized queries by default. Raw SQL is allowed only via `sql\`...\`` template tag, which still parameterizes interpolations.
- A CI lint (`eslint-plugin-no-raw-sql`) flags any `pool.query` outside a small allowlist (migrations and `packages/reports-engine`).
- All report builders use a query-builder DSL; user-supplied filters are bound, never concatenated.

### XSS / browser hardening

- React escapes by default; `dangerouslySetInnerHTML` is forbidden by ESLint rule.
- Web dashboard CSP (Caddy headers): `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://cdn.posplatform.pk; connect-src 'self' wss://api.posplatform.pk; frame-ancestors 'none';`.
- `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: geolocation=(), microphone=(), camera=()`.

### CORS

Strict allowlist:
- `https://app.posplatform.pk` (dashboard).
- `https://admin.posplatform.pk` (super admin web).
- Wildcard `*.posplatform.pk` is **not** used.
- POS desktop and mobile do not need CORS (no browser).
- Webhooks are CSRF-immune (signature-verified).

### Upload validation

- Menu images, receipt logos, support attachments.
- Max 5 MB; MIME sniffed via `file-type` (not trusted from `Content-Type`).
- Allowed: `image/png`, `image/jpeg`, `image/webp`, `application/pdf`.
- ClamAV scanning queued for any non-image upload (BullMQ `av-scan` queue, post-MVP can run on a sidecar).
- Stored in R2 with random `<ulid>.<ext>` names; never serve user-supplied filenames.

## 13.3 Audit System

### `audit_logs` table (tenant-scoped, immutable)

```sql
CREATE TABLE audit_logs (
  id BIGSERIAL,
  tenant_id UUID NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  actor_type TEXT NOT NULL CHECK (actor_type IN ('user','device','system','superadmin','third_party')),
  actor_id UUID,
  outlet_id UUID,
  module TEXT NOT NULL,
  action TEXT NOT NULL,
  resource_type TEXT,
  resource_id TEXT,
  before_state JSONB,
  after_state JSONB,
  ip_address INET,
  user_agent TEXT,
  device_id UUID,
  request_id UUID,
  pin_override_id UUID,
  metadata JSONB NOT NULL DEFAULT '{}',
  PRIMARY KEY (id, occurred_at)
) PARTITION BY RANGE (occurred_at);

CREATE INDEX idx_audit_tenant_module_time ON audit_logs(tenant_id, module, occurred_at DESC);
CREATE INDEX idx_audit_actor_time ON audit_logs(tenant_id, actor_id, occurred_at DESC);
CREATE INDEX idx_audit_resource ON audit_logs(tenant_id, resource_type, resource_id, occurred_at DESC);
```

Monthly partitions auto-created by a Postgres background job. Old partitions (>5 years) are detached and exported to R2 cold storage (still readable but not in active table).

### Immutability

- RLS policies allow `SELECT` and `INSERT` only for `pos_app`. `UPDATE` and `DELETE` raise `42501 permission denied` because no policy exists.
- DB-level: `REVOKE UPDATE, DELETE ON audit_logs FROM pos_app, pos_superadmin;` even bypassing RLS.
- A nightly hash chain job: each new partition's content is concatenated and SHA-256 hashed; the hash is stored in `audit_log_chain (partition_name, sha256, prev_sha256, computed_at)` and signed with an offline ed25519 key. Tampering would require breaking the chain; verification is part of the compliance export.

### Sensitive actions (always audited)

- `order:void`, `order:refund`, `order:discount_override`, `order:price_override`, `order:tax_override`.
- `payment:void`.
- `menu:price_change` (every individual price update).
- `user:create`, `user:update`, `user:delete`, `user:block`, `user:unblock`, `user:reset_pin`, `user:permission_override`.
- `cash_drawer:open` (no order context = unauthorized).
- `cash_book:adjustment`.
- `expense:create`, `expense:update`.
- `inventory:adjustment`, `inventory:waste`, `stock_transfer`, `recipe_change`.
- `compliance:credentials_change`, `compliance:enable`, `compliance:disable`, `compliance:abandon_invoice`.
- `feature_flag:override` (super admin).
- `client:create`, `client:suspend`, `client:cancel` (super admin).
- `pin_override` consumption.
- `auth:login`, `auth:login_failed`, `auth:logout`, `auth:locked`, `auth:shift_override`.

### Super admin audit (`platform_audit_logs`)

Defined in Part 2.1. Same immutability and chain. Read access requires super admin role + IP allowlist match; every read is itself audited.

### Retention & export

- Hot table: 24 months active.
- Cold storage: 5+ years on R2 (Pakistan financial-records minimum).
- Export endpoints emit a tamper-evident bundle: a JSONL file plus a `.sig` containing the partition hash chain segment and an ed25519 signature. The bundle is gzipped and uploaded to `pos-exports/audit/<tenant_id>/<year>/<month>.jsonl.gz`.
- Per-tenant manual export: `GET /api/v1/audit-logs/export.csv?from=&to=` streams gzipped CSV via R2 signed URL.

## 13.4 License Key System

### Key generation

Format: `POS-AAAA-BBBB-CCCC-DDDD-EEEE` (24 chars + dashes). Encoding: Crockford base32.

Generation steps:
1. Random 80 bits via `crypto.randomBytes(10)` → base32 → first 16 chars.
2. Append 4 chars from a checksum: `HMAC-SHA256(LICENSE_HMAC_SECRET, payload)` first 20 bits → base32 → first 4 chars.
3. Stored verbatim in `license_keys.key_value`; stored hashed (SHA-256) in `license_keys.key_signature` to enable lookup without revealing the key.

At activation:
1. Server recomputes checksum; mismatch → `INVALID_LICENSE`.
2. Looks up by hash; status must be `issued`.
3. Atomically: insert `devices` row with `fingerprint_hash`, mark `license_keys.status='activated'`.

### Device fingerprint

- Windows: `(MAC of primary NIC) + (CPU vendor_id + cpu_family + cpu_model from CPUID) + (volume serial of system disk)`.
- macOS (post-MVP): `IOPlatformUUID + Mac model identifier + boot volume UUID`.
- Hashed `SHA-256(<components> + DEVICE_KEY_PEPPER)`.
- Resilient to NIC reorder (uses primary NIC by metric, not order). On hardware change, the activation is **not** automatic; the device prompts "Hardware changed — contact admin". A super admin can call `POST /api/superadmin/v1/devices/:id/rebind` to bind to the new fingerprint, logged in audit.

### Heartbeat verification

Each heartbeat carries `X-Device-Sig` = ECDSA P-256 signature over `device_id || hlc || timestamp` using the device key (Part 4.3). Server rejects on missing or invalid signature.

### Revocation

Super admin clicks Revoke → `license_keys.status='revoked'`, `devices.is_active=false`, WebSocket `device:revoked` broadcast → the device's main process tears down sync, locks UI, displays "Device deactivated". Even offline devices, on next reconnect attempt, fail at the heartbeat step (server returns 401 `LICENSE_REVOKED`) and lock locally.

## 13.5 Anti-Fraud Controls

### Double-order prevention

- Idempotency key on `POST /api/v1/orders` is required. Server stores `(device_id, idempotency_key)` in Redis with 24h TTL plus the original 200 response. Replay returns the same response, no second insert.
- Server-side: orders for the same `(outlet_id, table_id)` are checked for an existing open order; conflict prompts manager confirmation client-side. A unique partial index enforces it server-side: `CREATE UNIQUE INDEX uq_open_table_order ON orders(outlet_id, table_id) WHERE status IN ('open','printed') AND order_type='dine_in';`.
- POS LAN coordination: when authority POS is reachable, it issues bill-number blocks; otherwise sequence is preallocated per device with a UUID-bound prefix range to make collisions impossible.

### Cash drawer anomaly

- Every cash drawer open emits `cash_drawer_events`. Opens not associated with a `payment` or `cash_book_entry` within ±10 seconds are flagged `unauthorized`.
- WebSocket `cash_drawer:unauthorized_open` to owner mobile push immediately; entry is also written to `notifications` and `audit_logs`.

### High-void rate

- Every shift, a worker computes `voided_total / gross_total`. If > tenant's `high_void_alert_pct`, alert chain triggers.
- Per-user view: cashiers with > 2x peer-average void rate over 7 days are surfaced in Manager dashboard's Fraud Insights panel.

### Large discount

- Order with `discount_pkr > tenant.large_discount_alert_threshold_pkr` requires manager PIN at creation time AND triggers a real-time alert.

### Out-of-hours order

- Orders created with `created_at` outside the outlet's `outlet_operating_hours` for that day are flagged. Reports show them; managers receive nightly digest.

### Server-side shift-hour enforcement

See Part 4.5: regardless of client clock or local checks, the server validates against PKT and `user_login_restrictions` for any state-mutating endpoint called by a POS user.

### IP and geo controls

- Super admin: IP allowlist (CIDR).
- POS device activation: country geo-IP check (must be PK) by default; super admin can opt-in disable for travelling demos.
- Failed-login geo anomaly (login from a country never seen before for this user) triggers 2FA challenge.

## 13.6 Secrets Lifecycle

- Dev: `.env` files, gitignored, generated from `.env.example` via `pnpm setup`.
- Prod: Doppler project per environment (`pos-prod`, `pos-staging`); secrets pulled at container start; never written to disk.
- Rotation: documented runbook `docs/runbooks/secret-rotation.md`. Bcrypt pepper, JWT keys, R2 keys, FBR HMAC keys, JazzCash creds all have explicit rotation procedures.
- Compromise drill: quarterly tabletop test where one secret is "compromised"; on-call follows the runbook end-to-end.

## 13.7 Backups & Disaster Recovery

- **Postgres**:
  - `pg_basebackup` nightly to R2 (encrypted with `age` using a recipient key held offline).
  - WAL archiving every 60s to R2 via `wal-g`.
  - Recovery target: RPO ≤ 5 min, RTO ≤ 1 hour.
  - Test restore monthly into a staging instance; restore success required to pass the runbook.
- **R2 buckets**: object versioning + 30-day retention on critical buckets.
- **POS local DBs**: every 6h local snapshot; 24h R2 upload (when online).
- **Doppler**: secrets exported weekly to an encrypted offline backup.

---

# PART 14 — COMPLETE REPORTS MODULE (45+ REPORTS)

## 14.0 Reporting Engine

File layout: `packages/reports-engine/src/<domain>/<report_key>.ts`. Each report exports:

```ts
export interface Report<TFilters, TRow> {
  key: string;
  title: { en: string; ur: string };
  category: ReportCategory;
  defaultEnabled: true;                               // per user decision
  permissions: PermissionKey[];
  filtersSchema: ZodSchema<TFilters>;
  columns: ColumnDef<TRow>[];
  build(filters: TFilters, ctx: TenantContext): Promise<{
    rows: TRow[];
    totals: Partial<TRow> & { _aggregates: Record<string, number> };
    offlineGapDays: { outlet_id: string; date: string }[];
  }>;
  exportFormats: ('csv' | 'pdf' | 'json')[];
}
```

### Conventions across every report

- **Filters** always include: `from` and `to` (PKT-aware, default = today's business day in tenant TZ), `outlet_ids[]` (default = all in user's outlet scope), `brand_ids[]`. Many add `order_types[]`, `user_ids[]`, `category_ids[]`.
- **Time grouping** uses `business_days.business_date` as the grouping key, NOT raw `created_at`, so a sale at 02:00 AM belongs to the previous business day if `business_day_cutover_hour=4`.
- **Currency formatting**: PKR with Pakistani grouping (1,00,000) in CSV/PDF; raw numbers in JSON.
- **Read replica**: all report queries route to `DATABASE_REPLICA_URL` connection. The route handler sets `SET LOCAL transaction_read_only = on` defensively.
- **Pagination**: 200 rows per page in UI; export modes stream the full result.
- **Offline-day flagging**: every report's response includes `offlineGapDays` derived from `branch_online_status` history (joined against the date range and outlet filter). The dashboard UI renders a yellow banner: "Outlet X was offline on Y days during this period: ...". Per the user decision: "if the report is about over all business then take care of this things as well… this branch was offline for these days when this report generate".
- **Toggleability**: each report has a row in `feature_flags` keyed `report:<key>` defaulting ON; `client_feature_overrides` can disable it per client.

### Saved & scheduled reports

```sql
CREATE TABLE saved_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  user_id UUID NOT NULL,
  report_key TEXT NOT NULL,
  display_name TEXT NOT NULL,
  filters JSONB NOT NULL,
  is_shared_with_role TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE scheduled_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  saved_report_id UUID REFERENCES saved_reports(id) ON DELETE CASCADE,
  cron_expression TEXT NOT NULL,                  -- in PKT
  format TEXT NOT NULL CHECK (format IN ('csv','pdf','json')),
  recipients_email TEXT[] NOT NULL DEFAULT '{}',
  recipients_whatsapp TEXT[] NOT NULL DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT true,
  next_run_at TIMESTAMPTZ,
  last_run_at TIMESTAMPTZ,
  last_run_ok BOOLEAN,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE report_delivery_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  scheduled_report_id UUID NOT NULL REFERENCES scheduled_reports(id) ON DELETE CASCADE,
  ran_at TIMESTAMPTZ NOT NULL,
  duration_ms INT,
  rows_returned INT,
  output_url TEXT,                                -- R2 signed URL
  channels_sent JSONB NOT NULL,
  ok BOOLEAN NOT NULL,
  error TEXT
);
```

## 14.1 Report Catalog

For each report below: data sources, query sketch, filters, columns, totals, export formats, offline awareness. SQL is illustrative; production code uses the query builder.

Permissions baseline: `reports:view:<category>`. Sensitive financial reports also require `reports:view:financial`.

### A. Sales Reports

**A1. `sales.summary` — Sales Summary**
- Sources: `orders`, `order_items`, `payments`, `business_days`.
- Filters: from, to, outlet_ids, brand_ids, order_types.
- Columns: business_date, orders_count, gross_pkr, discount_pkr, net_pkr, gst_pkr, service_charge_pkr, total_pkr, voids_pkr, refunds_pkr, aov_pkr.
- Totals across all rows.
- Query sketch:
  ```sql
  SELECT bd.business_date,
         count(o.id) FILTER (WHERE o.status NOT IN ('cancelled','voided')) AS orders_count,
         sum(o.subtotal_pkr) AS gross_pkr, ...
  FROM business_days bd
  LEFT JOIN orders o ON o.business_day_id = bd.id
  WHERE bd.outlet_id = ANY($outlet_ids) AND bd.business_date BETWEEN $from AND $to
  GROUP BY bd.business_date ORDER BY bd.business_date;
  ```
- Exports: CSV, PDF, JSON.

**A2. `sales.itemized` — Itemized Sales** — per-item qty + revenue + tax.
**A3. `sales.category_performance` — Category Performance** — grouped by `menu_categories`.
**A4. `sales.department_summary` — Department Summary** — grouped by `departments`.
**A5. `sales.hourly` — Hourly Sales** — grouped by hour (PKT) within range.
**A6. `sales.hourly_trends` — Hourly Sales Trends** — weekday × hour heatmap.
**A7. `sales.hourly_tracking` — Hourly Sales Tracking** — today vs yesterday vs last-week-same-day.
**A8. `sales.hourly_by_category` — Hourly Sales by Category**.
**A9. `sales.hourly_by_item` — Hourly Sales by Item**.
**A10. `sales.date_wise_summary` — Date-Wise Summary** — daily roll-ups including offline-day flag column.
**A11. `sales.day_wise_item_matrix` — Day-Wise Item Sale Matrix** — pivot date × item.
**A12. `sales.order_type_wise` — Order Type-Wise Sales** — dine-in / takeaway / delivery / advance / catering.
**A13. `sales.multi_outlet_comparison` — Multi-Outlet Comparison** — KPI side-by-side; flags any outlet's offline days inside the range.

### B. Order / Invoice Reports

**B1. `orders.all_bills` — All Bills / Invoice Wise**
- Columns: bill_number, plt_number, business_date, time, type, table, waiter, cashier, items_count, subtotal, discount, tax, service_charge, total, payment_methods, status, fbr_invoice_no.
- Filters: status (paid, voided, refunded), order_type, payment_method.

**B2. `orders.register_summary` — Register Summary** — one register's totals.
**B3. `orders.registers` — Registers Report** — all registers in range.
**B4. `orders.date_sale` — Date Sale Report** (Pizza Planet baseline).
**B5. `orders.cashier_wise` — Cashier-Wise Report** — per cashier KPI.
**B6. `orders.customer_wise` — Customer-Wise Report** — per customer order list.
**B7. `orders.customer_wise_summary` — Customer-Wise Summary** — totals per customer.
**B8. `orders.waiter_wise_product` — Waiter-Wise Product Report** — per waiter, item performance.

### C. Variant / Item Reports

**C1. `variants.wise` — Variant-Wise Report** — every variant qty + revenue.
**C2. `variants.wise_summary` — Variant-Wise Summary** — grouped by parent item.
**C3. `variants.order_type_wise` — Order-Type-Wise Variant**.
**C4. `items.product_wise` — Product-Wise Report**.
**C5. `items.day_wise_product_sale` — Day-Wise Product Sale**.

### D. Financial Reports

**D1. `finance.cash_report` — Cash Report / Sale Report 2** (Pizza Planet baseline).
**D2. `finance.daily_cash_book` — Daily Cash Book**.
**D3. `finance.daily_settlement` — Daily Settlement Report**.
**D4. `finance.discount` — Discount Report**.
**D5. `finance.discounted_orders` — Discounted Orders Report**.
**D6. `finance.void_refund` — Void & Refund Report**.
**D7. `finance.sale_return` — Sale Return Report**.
**D8. `finance.service_charges` — Service Charges Report**.
**D9. `finance.expenses` — Expense Report**.
**D10. `finance.bank_deposits` — Bank Deposit Report**.
**D11. `finance.partner_profit` — Partner Profit Report** `[FEATURE FLAG: partner_profit_reports]` (Arch B).
**D12. `finance.franchise_royalty` — Franchise Royalty Report** `[FEATURE FLAG: franchise_royalty]` (Arch C).

Query example for D2:
```sql
SELECT bd.business_date,
       dcb.opening_balance_pkr,
       dcb.cash_in_pkr,
       dcb.cash_out_pkr,
       dcb.closing_balance_pkr,
       (SELECT json_agg(cbe ORDER BY occurred_at)
        FROM cash_book_entries cbe WHERE cbe.business_day_id = bd.id) AS entries
FROM business_days bd
JOIN daily_cash_books dcb ON dcb.business_day_id = bd.id
WHERE bd.outlet_id = ANY($outlet_ids) AND bd.business_date BETWEEN $from AND $to;
```

### E. Due Orders Reports

**E1. `due.care_of_wise` — Care-Of-Wise Due**.
**E2. `due.customer_wise` — Customer-Wise Due**.
**E3. `due.staff_wise` — Staff-Wise Due**.
**E4. `due.order_type_wise` — Order-Type-Wise Due**.
**E5. `due.paid` — Due Orders Paid**.

### F. Inventory / Cost Reports `[FEATURE FLAG: inventory]`

**F1. `inventory.stock` — Stock Report** — current snapshot per outlet.
**F2. `inventory.stock_issue` — Stock Issue Report**.
**F3. `inventory.item_consume` — Item Consume Report** — from `inventory_movements` where `kind='consumed'`.
**F4. `inventory.product_cost` — Product Cost Report** — cost composition per menu item.
**F5. `inventory.product_cost_result` — Product Cost Result** — expected vs actual cost variance.
**F6. `inventory.waste_log` — Waste Log Report**.
**F7. `inventory.vendor_ledger` — Vendor Detail / Ledger**.
**F8. `inventory.purchase_detail` — Purchase Detail**.
**F9. `inventory.raw_material_sale` — Raw Material Sale Report**.

### G. Delivery Reports `[FEATURE FLAG: delivery]`

**G1. `delivery.performance` — Delivery Performance Report** — SLA hits, average delivery time, failure rate.
**G2. `delivery.rider_performance` — Rider Performance Report** — per rider KPIs + COD reconciliations.

### H. Customer / Loyalty Reports `[FEATURE FLAG: loyalty]`

**H1. `loyalty.customer` — Customer Loyalty Report**.
**H2. `loyalty.campaign_redemption` — Campaign Redemption Report**.

### I. Review Reports `[FEATURE FLAG: reviews]`

**I1. `reviews.summary` — Review Summary**.
**I2. `reviews.order_wise` — Order-Wise Reviews**.
**I3. `reviews.item_wise` — Food-Item-Wise Reviews**.
**I4. `reviews.question_wise` — Question-Wise Analysis**.

### J. Compliance Reports `[FEATURE FLAG: fbr_compliance | pra_compliance]`

**J1. `compliance.fbr` — FBR Compliance Report** — success rate, pending, rejected, abandoned.
**J2. `compliance.tax` — Tax Report** — GST + service charge collected, FBR submission status.
**J3. `compliance.audit_log` — Audit Log Report** — filterable audit log export.
**J4. `compliance.gap` — Compliance Gap Report** — windows when `fbr_compliance` was OFF, list of orders, totals.

### K. Cancelled Orders Reports

**K1. `cancelled.made_unmade` — Made/Unmade Food Order**.
**K2. `cancelled.items` — Cancelled Items Report**.

### Discovered from Pizza Planet baseline (kept for parity)

The Pizza Planet system had 12 report tabs in Members Record (Daily Report 2, Sale Report 2, All Bills, Return, Report (Cash Book), Product Costing, Item Consume, Product Cost Result, Sale Report Final, Expense, Service Charges, Date Sale). All are mapped to reports above:
- Daily Report 2 → A10 + B1 hybrid (provided as A10 with item-detail drill-down).
- Sale Report 2 → D1.
- All Bills → B1.
- Return → D7.
- Report (Cash Book) → D2.
- Product Costing → F4.
- Item Consume → F3.
- Product Cost Result → F5.
- Sale Report Final → A1.
- Expense → D9.
- Service Charges → D8.
- Date Sale → B4.

Total: **47 reports** at MVP, every one toggleable via `feature_flags` row `report:<key>` (default ON).

## 14.2 Export Formats

- **CSV**: streamed via `csv-stringify`. UTF-8 BOM for Excel compatibility. Pakistani number grouping.
- **PDF**: rendered via Puppeteer (headless Chromium) using a React component template `packages/reports-engine/templates/<report>.tsx`. Branded with the tenant logo and a generated-at timestamp in PKT.
- **JSON**: raw rows + totals + offlineGapDays.

## 14.3 Offline-aware computation

When any branch in the filter has offline days within the range, the report:
1. Adds an `is_offline_period BOOLEAN` column on row level if the row is bucketed by date.
2. Adds a `offlineGapDays` array in the response payload.
3. Adds a footer note in PDF: "Note: outlet X was offline for Y day(s) in this period. Figures may be incomplete if any orders were not yet synced at the time of report generation."
4. Reports that require live cross-branch consistency (e.g., A13 multi-outlet comparison) refuse to run if any branch in the filter has been offline > 24h **and** has unsynced records pending; instead returns a friendly error "Sync pending; please retry once branches reconnect".

## 14.4 Performance & caching

- All queries use the read replica.
- Composite indexes on `business_days(outlet_id, business_date)`, `orders(outlet_id, business_day_id)`, `order_items(order_id)`, `payments(order_id)`, and partial indexes on status filters.
- A nightly materialized view `mv_daily_outlet_kpis` is refreshed at 03:00 PKT for the previous business day, used by A1, A12, A13 and the dashboards. Live data (today) bypasses the MV and queries directly.
- Reports > 50k rows queue a background BullMQ job and email/notify when ready (`scheduled-reports` queue path used).

---

# PART 15 — UI/UX DESIGN SYSTEM

Guiding rules from user decision: dark/light/system modes, super-admin-configurable colors, Pakistan-first UX (icons, meaningful colors, low-literacy friendly), POS speed-first.

## 15.1 Design Tokens

Tokens live in `packages/ui-pos/tokens` and `packages/ui-dashboard/tokens` (shared base, surface-specific overrides). Output as CSS custom properties + JS constants.

### Color palette (semantic, not raw)

Base neutral scale (light theme):
```
--color-neutral-0:   #FFFFFF
--color-neutral-50:  #F8FAFC
--color-neutral-100: #F1F5F9
--color-neutral-200: #E2E8F0
--color-neutral-300: #CBD5E1
--color-neutral-400: #94A3B8
--color-neutral-500: #64748B
--color-neutral-600: #475569
--color-neutral-700: #334155
--color-neutral-800: #1E293B
--color-neutral-900: #0F172A
```

Semantic tokens (light theme defaults; dark theme inverts):
```
--bg-canvas:        var(--color-neutral-50)
--bg-surface:       var(--color-neutral-0)
--bg-elevated:      var(--color-neutral-0)
--bg-muted:         var(--color-neutral-100)
--border-default:   var(--color-neutral-200)
--border-strong:    var(--color-neutral-300)
--text-primary:     var(--color-neutral-900)
--text-secondary:   var(--color-neutral-600)
--text-muted:       var(--color-neutral-500)
--text-inverse:     var(--color-neutral-0)
```

Intent tokens (color = meaning, per user decision):
```
--intent-success:   #16A34A     /* confirmed, paid, on-track */
--intent-info:      #0284C7     /* delivery, neutral status */
--intent-warning:   #D97706     /* SLA warning, low stock */
--intent-danger:    #DC2626     /* error, void, refund, expired */
--intent-pending:   #F59E0B     /* awaiting, sync pending */
--intent-deal:      #0D9488     /* active deal, promo */
--intent-occupied:  #DC2626     /* table occupied (red) */
--intent-free:      #16A34A     /* table free (green) */
--intent-reserved:  #D97706     /* table reserved (amber) */
--intent-billed:    #0284C7     /* table billed, awaiting payment */
--intent-oos:       var(--color-neutral-400) /* out of service / 86 */
```

Dark theme overrides:
```
--bg-canvas:        #0B1220
--bg-surface:       #111827
--bg-elevated:      #1F2937
--bg-muted:         #1A2435
--border-default:   #1F2A3D
--border-strong:    #2D3A52
--text-primary:     #F8FAFC
--text-secondary:   #94A3B8
--text-muted:       #64748B
```

Intent colors keep their hue in dark mode but lower saturation by 5% and increase L by 6%, applied via `oklch()` adjustment to preserve perceived contrast.

All intent colors meet WCAG 2.2 AA contrast (≥4.5:1 normal text) on both `--bg-canvas` and `--bg-surface` in both themes; verified by a CI test using `culori` library.

### Typography

```
--font-family-base:  'Inter', system-ui, sans-serif
--font-family-urdu:  'Noto Nastaliq Urdu', 'Jameel Noori Nastaleeq', serif
--font-family-mono:  'JetBrains Mono', monospace

--font-size-xs:   12px
--font-size-sm:   14px
--font-size-base: 16px            /* minimum allowed text size in POS */
--font-size-lg:   18px
--font-size-xl:   20px            /* prices in POS */
--font-size-2xl:  24px            /* totals */
--font-size-3xl:  30px
--font-size-4xl:  36px            /* receipt total preview */

--font-weight-regular:  400
--font-weight-medium:   500
--font-weight-semibold: 600
--font-weight-bold:     700

--line-height-tight: 1.2
--line-height-base:  1.5
--line-height-loose: 1.75
```

Urdu lines use `line-height-loose` because Nastaliq scripts need vertical room.

### Spacing scale (4-px base grid)

```
--space-0:  0
--space-1:  4px
--space-2:  8px
--space-3:  12px
--space-4:  16px
--space-5:  20px
--space-6:  24px
--space-8:  32px
--space-10: 40px
--space-12: 48px
--space-16: 64px
```

### Radius

```
--radius-xs:  2px
--radius-sm:  4px
--radius-md:  8px      /* default for buttons, inputs */
--radius-lg:  12px     /* cards, modals */
--radius-xl:  16px     /* product tiles */
--radius-2xl: 24px
--radius-full: 9999px
```

### Shadow

```
--shadow-xs: 0 1px 2px rgba(15,23,42,0.04)
--shadow-sm: 0 1px 3px rgba(15,23,42,0.06), 0 1px 2px rgba(15,23,42,0.04)
--shadow-md: 0 4px 6px rgba(15,23,42,0.07), 0 2px 4px rgba(15,23,42,0.05)
--shadow-lg: 0 10px 15px rgba(15,23,42,0.10)
--shadow-xl: 0 20px 25px rgba(15,23,42,0.12)
```

Dark mode shadows use `rgba(0,0,0,0.4)` base with halved opacity.

### Motion

```
--motion-duration-instant: 75ms
--motion-duration-fast:    150ms
--motion-duration-base:    200ms
--motion-duration-slow:    300ms
--ease-out:    cubic-bezier(0.16, 1, 0.3, 1)
--ease-in-out: cubic-bezier(0.4, 0, 0.2, 1)
```

A `prefers-reduced-motion` override forces all durations to `0ms`. POS app respects this from OS.

## 15.2 POS-Specific Design Rules

- **Touch target**: minimum 60×60 px (`--space-15` = 60). Achieved by `IconButton` and product tiles.
- **Item grid breakpoints**:
  - 10–11.9 inch (1280×800): 3 columns, tile 200×200.
  - 12–14.9 inch (1366×768+): 4 columns, tile 180×180.
  - 15+ inch (1920×1080): 5 columns, tile 192×192.
- **Minimum text sizes**: 16 px body, 20 px prices, 24 px totals, 36 px receipt total preview.
- **Color semantics** (mirror intent tokens above): green=confirmed, red=cancelled/error, orange=pending, blue=delivery/info, teal=active deal.
- **No hover-only affordances**: every interaction available via tap; hover purely cosmetic. POS-specific components ship without `:hover` rules that change size or layout.
- **Audio feedback** (WAV files in `apps/pos-desktop/assets/sounds/`):
  - Order saved: `confirm.wav` (300 ms, cheerful chime).
  - Error: `error.wav` (200 ms, two-tone descending).
  - New KDS ticket: `new-ticket.wav` (400 ms, distinct from confirm).
  - Cash drawer open: `drawer.wav`.
  - All sounds toggleable globally and per device. Default volume 70%.
- **Iconography**: `Lucide` icon set as base; custom POS icons (cash, cash drawer, receipt with QR, KDS) drawn in-house, 24 px stroke 1.5. Every icon paired with a short label by default; "icon-only" variant only for users who explicitly enable a denser layout.
- **Confirmation discipline**: destructive actions (void, refund, delete) require an `intent='danger'` confirm modal with the action verb in the button label (e.g., "Void order"), never "OK / Cancel".
- **Loading states**: skeletons preferred over spinners for content; spinners only for button-pressed-then-waiting states under 2 s.
- **Error states**: inline error banner above the affected control with the error code badge for support purposes.

## 15.3 Urdu / RTL Support

### RTL strategy

- HTML root: `<html dir="rtl" lang="ur">` toggled by `next-intl` based on user locale.
- All CSS uses **logical properties** (`margin-inline-start`, `padding-inline-end`, `inset-inline-start`) instead of `left/right`. Prevents flips needing manual mirroring.
- A small set of components that must visually mirror (icons indicating direction) use `[dir=rtl]` selector to apply `transform: scaleX(-1)`. Documented in `packages/ui-pos/docs/rtl.md`.
- POS desktop app boots in the locale set in `client_settings.default_locale`; users can override per device. Preferences persisted in `users.preferred_locale`.

### Font loading

- Inter loaded as variable font (`Inter.var.woff2`) via `<link rel="preload">` from `cdn.posplatform.pk`.
- Noto Nastaliq Urdu loaded only when locale is `ur`; subset to common Urdu glyph block via `pyftsubset` at build time to reduce file size from ~1 MB to ~300 KB.
- Receipt printers cannot render Nastaliq directly: pre-rasterized strips per Part 10.3.

### Mixed-direction content

- Never combine Urdu and English in the same text node. Use `<bdi>` (`<bdi>{englishWord}</bdi>`) when an Urdu sentence references an English brand name.
- Numbers always rendered with Latin digits (per Pakistani business norm) regardless of locale. Tested with `Intl.NumberFormat('en-PK')`.

### Number formatting (Pakistani grouping)

- `Intl.NumberFormat('en-PK')` produces the desired `1,00,000` grouping. A helper `formatPkr(n)` lives in `packages/i18n/src/format.ts`.
- Currency symbol `Rs.` prepended in receipts and `₨` in dashboards (configurable per tenant).

### Date and time

- Date: `DD/MM/YYYY` baseline; `dd MMM yyyy` for narrative contexts. Exclusively PKT.
- Time: 12-hour with AM/PM in dashboards and receipts; 24-hour for KDS and audit logs.
- All formatting via `date-fns-tz` with `Asia/Karachi`.

### Keyboard / IME

- Web dashboard supports OS-level Urdu IMEs out of the box.
- POS desktop ships an on-screen Urdu keyboard component for the Remarks input (toggle button in the top-right of the modal). Layout: phonetic Urdu (CRULP).
- Search inputs auto-detect script: typing Latin chars searches English fields; typing Urdu chars searches `*_ur` fields (`menu_items.display_name_ur`, etc.).

## 15.4 Theme Configuration System

### Storage

```sql
CREATE TABLE theme_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  scope TEXT NOT NULL CHECK (scope IN ('tenant_default','outlet_override','user_preference')),
  outlet_id UUID,
  user_id UUID,
  mode TEXT NOT NULL CHECK (mode IN ('light','dark','system')),
  primary_color_hex TEXT NOT NULL DEFAULT '#0F766E',
  accent_color_hex TEXT NOT NULL DEFAULT '#16A34A',
  brand_logo_url TEXT,
  receipt_header_logo_url TEXT,
  custom_overrides JSONB NOT NULL DEFAULT '{}',  -- super-admin-allowed token overrides
  set_by_superadmin BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_theme_tenant_scope ON theme_configs(tenant_id, scope);
```

### Resolution order

1. User preference (`user_preference`).
2. Outlet override (`outlet_override`).
3. Tenant default (`tenant_default`).
4. Platform default (compiled into the app).

The API endpoint `GET /api/v1/theme/effective` returns the merged token map. Dashboard injects them as CSS custom properties on `<html>` at runtime; switching themes does not require a build.

### Super admin control

- The Super Admin Panel (`apps/superadmin-web`) has a Theme Editor per client: pick primary, accent, mode default, and which token overrides are allowed for the client to further tweak.
- Live preview pane renders sample components (POS button, dashboard card, receipt preview) before saving.
- Allowed-override list defaults to: `primary_color`, `accent_color`, `brand_logo`, `receipt_header_logo`. Super admin can grant access to additional tokens (e.g., neutral hue) per client.
- Theme changes broadcast a `theme:updated` WebSocket event; all connected clients refresh their effective theme without reload.

### Accessibility audit

- A scheduled CI job runs `axe-core` against every dashboard route in light + dark themes and fails on any new violation.
- POS app's Storybook has automated WCAG checks for all components.

---

# PART 16 — WEBSOCKET EVENT SYSTEM

Real-time eventing is the nervous system of the platform. Every status change a human cares about flows through here, with deterministic delivery to the right surfaces.

## 16.0 Transport & Topology

- **Cloud server**: Socket.io 4 inside `apps/api`. Path: `/ws`. Auth: same JWT as REST, passed in `auth` handshake field; rejected handshakes never open a socket.
- **Horizontal scale**: `@socket.io/redis-adapter` connected to the same Redis cluster used by BullMQ. Allows multiple API replicas to broadcast across the fleet.
- **Local LAN bridge**: `apps/pos-desktop` main process runs an embedded Socket.io server bound to `127.0.0.1` and the LAN interface. KDS, customer-facing display, and any sister POS device on the same outlet connect to it via mDNS discovery (`_pos._tcp.local`).
- **Bridge logic**: when cloud is reachable, the main process subscribes to its outlet's cloud namespace and republishes events to the LAN. When offline, LAN-only events keep the kitchen running; on reconnect, a buffered replay catches the cloud up.
- **Heartbeat**: Socket.io ping every 25 s; client considered disconnected after two missed pings (50 s).

## 16.1 Event Namespace Structure

Namespaces enforce coarse-grained tenant isolation; rooms scope further. Connection requires permission for the namespace.

| Namespace | Joiners | Purpose |
|---|---|---|
| `/superadmin` | super admin users | platform-wide events, branch fleet status |
| `/tenant/<client_id>` | dashboard, mobile (owners/managers/HQ/partner) | tenant-wide events |
| `/outlet/<outlet_id>` | dashboard (manager scoped), POS bridge | outlet operations |
| `/pos/<outlet_id>/<device_id>` | individual POS device | device-specific events |
| `/kds/<outlet_id>` | KDS devices, kitchen printers | kitchen events |
| `/customer-display/<device_id>` | customer-facing display | one-way mirror events |

Rooms inside namespaces:
- `outlet:<outlet_id>` joined by all dashboard sockets that should see that outlet's events (per `outlet_scope`).
- `role:<role_key>` for role-targeted events (e.g., only managers see `void:requested`).
- `user:<user_id>` for user-direct events (e.g., `user:blocked`).
- `station:<station_id>` for KDS station filters.

## 16.2 Event Envelope

Every event uses a uniform envelope, validated by Zod from `@pos/websocket-events`:

```ts
interface WsEventEnvelope<TPayload> {
  event: string;                  // 'order:created'
  v: 1;                           // schema version per event name
  emitted_at: string;             // ISO timestamp UTC
  hlc: string;                    // hybrid logical clock
  tenant_id: string;
  outlet_id?: string;
  device_id?: string;
  request_id?: string;            // correlates with REST request that triggered
  causation_id?: string;          // event id that caused this one
  id: string;                     // ULID
  payload: TPayload;
}
```

Wire format: JSON unless gzip threshold > 8 KB (then `permessage-deflate`).

## 16.3 Event Catalog

For each event: payload, emitter, receivers, side effects, idempotency notes.

### Order lifecycle

**`order:created`**
- Payload: `{ order_id, bill_number, plt_number, order_type, table_id?, total_pkr, items_count }`.
- Emitter: `apps/api` after a successful order insert.
- Receivers: `/outlet`, `/tenant`, `/kds` (if any items routed there), `/customer-display` of the originating POS.
- Side effects: dashboard live order list refresh; KDS receives a kitchen ticket if there are kitchen items.
- Idempotency: event id derived from `order_id + 'created'`; downstream consumers de-dupe by id.

**`order:updated`** — items added/removed/modified while open. Payload includes a `diff` (added, removed, changed).

**`order:status_changed`** — status transitions (`open→printed→paid→cancelled`).
- Payload: `{ order_id, from_status, to_status, by_user_id, reason? }`.

**`order:item_status_changed`** — a single item's prep state changed on KDS.
- Payload: `{ order_id, order_item_id, station_id, status: 'queued'|'in_progress'|'ready'|'bumped' }`.
- Emitter: KDS device or kitchen printer ack endpoint.

**`order:ready`** — every item bumped; cashier and customer-display notified.

**`order:held`**, **`order:released`** — hold lifecycle.

**`order:voided`** — void completed (after manager approval).
- Payload: `{ order_id, total_pkr, reason, approved_by }`.
- Receivers: `/tenant` (owners' real-time void feed).

**`order:refunded`** — partial or full refund.

**`order:transferred`** — table transfer or merge.

### Tables

**`table:status_changed`** — free/occupied/reserved/billed/oos.
**`table:transferred`** — between sections or to a merged table.
**`table:merged`**, **`table:split`**.

### Menu and availability

**`menu:updated`** — menu version published; payload contains `menu_version_id`. POS apps invalidate their cached menu.

**`menu:pushed_to_branches`** (Arch C) — HQ pushed a version to franchisee outlets.

**`item:availability_changed`** — a single item 86'd or restored.
- Payload: `{ menu_item_id, variant_id?, is_available, reason? }`.
- Receivers: `/outlet`, `/kds` (so it can grey out queued items if unavailable for re-fire).

**`pricing_schedule:activated`** / **`pricing_schedule:deactivated`** — happy hour starts/ends.

### Kitchen

**`kitchen:ticket_created`**
- Payload: `{ ticket_id, order_id, station_id, items: [{ menu_item_id, qty, modifiers, remarks, target_prep_seconds }] }`.
- Receivers: KDS at the station, kitchen printer service.

**`kitchen:ticket_status_changed`** — in_progress/ready/bumped at ticket level.

**`kitchen:ticket_recalled`** — unbump within RECALL window.

**`kitchen:ticket_reprinted`** — audit trail trigger on kitchen reprint.

### Sync

**`sync:progress`** — per device, batches advancing.
- Payload: `{ device_id, phase: 'push'|'pull', sent, accepted, conflicted, total }`.

**`sync:complete`**, **`sync:failed`**.

**`sync:conflict_detected`** — manager-visible conflict summary on the dashboard.

### Branch / device

**`branch:offline`** — 5 min without heartbeat.
- Payload: `{ outlet_id, since: ISO, last_known_pending_outbox: int }`.
- Receivers: `/tenant` (owner), and `/superadmin` after 10 min.

**`branch:online`** — heartbeat resumed; payload includes downtime duration.

**`device:registered`**, **`device:revoked`**, **`device:rebound`**.

**`device:heartbeat_late`** — between 2 and 5 minutes of silence (early warning).

### Authorization / users

**`void:requested`** — cashier requests void.
- Payload: `{ order_id, requested_by, reason, total_pkr }`.
- Receivers: managers in the outlet (`role:manager` room).

**`void:approved`**, **`void:rejected`** — reply to the requesting POS.

**`refund:requested`**, **`refund:approved`**, **`refund:rejected`**.

**`pin_override:granted`**, **`pin_override:used`**, **`pin_override:expired`**.

**`user:blocked`** — instant block; payload `{ user_id, reason, by }`.
- Receivers: every namespace where this user might be active; the POS device tears down the user's session immediately on receipt.

**`user:unblocked`**, **`user:role_changed`**, **`user:permission_overridden`**.

**`shift:started`**, **`shift:ended`**, **`shift:override_granted`**.

### Money / fraud

**`cash_drawer:opened`** — every legitimate open.
**`cash_drawer:unauthorized_open`** — anomaly (no order/event tied within ±10 s).
**`cash_drawer:closed`** — with shift session id.

**`large_discount:applied`** — above tenant threshold.
**`high_void_rate:detected`** — cashier or shift breaches threshold.
**`bank_deposit:created`**.
**`expense:created`**.

### Inventory

**`low_stock:alert`** — inventory item at/under reorder point.
**`stock:adjusted`**, **`waste:logged`**, **`po:received`**, **`po:partially_received`**, **`po:cancelled`**.
**`recipe:updated`**.

### Compliance

**`fbr:submitted`** — invoice accepted; payload includes invoice number + QR data; POS uses to reprint.
**`fbr:rejected`**, **`fbr:retry_scheduled`**, **`fbr:abandoned`**.
**`fbr:queue_depth_high`** — fleet-wide over threshold (super admin event).
**`compliance:enabled`**, **`compliance:disabled`**.

### Delivery

**`delivery:assigned`** — rider assigned.
**`delivery:status_changed`** — picked_up / en_route / delivered / failed.
**`delivery:cod_reconciled`**, **`delivery:cod_variance`**.
**`thirdparty:order_received`** — webhook accepted.
**`thirdparty:order_cancelled`**.

### SLA

**`sla:warning`** — 80% of target time elapsed.
**`sla:breach`** — 100% exceeded.

### Notifications & system

**`notification:new`** — a row inserted in `notifications`; recipient is in the room.
**`notification:read`** — cross-device sync of read state.
**`theme:updated`** — theme tokens changed; clients refresh.
**`feature_flag:changed`** — client-effective flag changed; clients refetch.
**`app_version:minimum_required_changed`** — forces update prompt.

## 16.4 Event Authoring & Reliability

- **Outbox pattern** for cloud-emitted events: every domain transaction inserts an `event_outbox` row in the same DB transaction; a single dispatcher reads new rows and emits to Socket.io. This guarantees "event emitted iff transaction committed".
  ```sql
  CREATE TABLE event_outbox (
    id BIGSERIAL PRIMARY KEY,
    tenant_id UUID,
    event TEXT NOT NULL,
    envelope JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    dispatched_at TIMESTAMPTZ
  );
  CREATE INDEX idx_event_outbox_pending ON event_outbox(id) WHERE dispatched_at IS NULL;
  ```
- **Replay** on reconnect: clients send last-seen `id` (or `hlc`) on (re)connect; the server delivers any missed events from outbox-derived per-room ring buffers (10 min retention).
- **Idempotency**: receivers de-dupe by envelope `id`. Local stores keep a 1000-event bloom filter to drop replays.
- **Backpressure**: a slow client is throttled by Socket.io's per-socket buffer; if the buffer exceeds 1 MB the connection is dropped, forcing reconnection and replay (safer than dropping individual events).
- **Authorization on each event**: a Socket.io middleware checks the user's role/outlet scope against the event's required permission before relaying. Cross-outlet leakage is impossible.
- **Audit trail**: events with `auditable: true` flag (e.g., `cash_drawer:unauthorized_open`) also write `audit_logs` rows.

## 16.5 Local-LAN Specifics

- Discovery: KDS publishes `_pos-kds._tcp.local` on the LAN; POS publishes `_pos-cashier._tcp.local`. Each subscribes to peers it cares about.
- Authentication on LAN: a per-outlet shared secret derived from the license keys of all activated devices (rotated when a device is added/revoked) signs each LAN message with HMAC-SHA256.
- Failover: if the cloud bridge is down, KDS still receives `kitchen:ticket_created` from the local POS bridge. Once cloud returns, the bridge replays missed events with `causation_id` so duplicates are dropped.

---

# PART 17 — NOTIFICATION SYSTEM

Notifications wrap and amplify the WebSocket events of Part 16, persisting them and routing to the right channels based on user preference and event criticality.

## 17.1 Channels

| Channel | Provider | Real-time | Persisted | Critical bypass quiet hours |
|---|---|---|---|---|
| In-app | Socket.io + `notifications` row | yes | yes | n/a |
| Mobile push | Expo Push (FCM/APNs) | yes | yes | yes |
| WhatsApp | Meta Cloud API | near-RT | yes | yes |
| SMS | JazzCash BSMS or Telenor BSMS (configurable) | near-RT | yes | yes |
| Email | Resend (chosen over SendGrid: simpler API, predictable pricing for our volume) | minutes | yes | no |

## 17.2 Schema

```sql
CREATE TYPE notification_severity AS ENUM ('info','success','warning','danger','critical');
CREATE TYPE notification_channel AS ENUM ('in_app','push','whatsapp','sms','email');

CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  outlet_id UUID,
  recipient_user_id UUID,                     -- nullable: role-broadcast notifications
  recipient_role_key TEXT,                    -- when fanned by role
  event_key TEXT NOT NULL,                    -- e.g. 'branch:offline', 'cash_drawer:unauthorized'
  severity notification_severity NOT NULL,
  title_en TEXT NOT NULL,
  title_ur TEXT,
  body_en TEXT NOT NULL,
  body_ur TEXT,
  action_url TEXT,                            -- deep link
  resource_type TEXT,
  resource_id TEXT,
  data JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  read_at TIMESTAMPTZ,
  archived_at TIMESTAMPTZ
);
CREATE INDEX idx_notif_user_unread ON notifications(recipient_user_id, created_at DESC) WHERE read_at IS NULL;
CREATE INDEX idx_notif_tenant_event ON notifications(tenant_id, event_key, created_at DESC);

CREATE TABLE notification_preferences (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL,
  default_channels notification_channel[] NOT NULL DEFAULT ARRAY['in_app','push']::notification_channel[],
  per_event JSONB NOT NULL DEFAULT '{}',     -- { 'branch:offline': ['push','whatsapp'], ... }
  quiet_hours_start_pkt TIME,
  quiet_hours_end_pkt TIME,
  push_token TEXT,
  push_token_platform TEXT CHECK (push_token_platform IN ('ios','android')),
  push_token_updated_at TIMESTAMPTZ,
  whatsapp_number TEXT,
  sms_number TEXT,
  email TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE notification_dispatch_logs (
  id BIGSERIAL PRIMARY KEY,
  notification_id UUID NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
  channel notification_channel NOT NULL,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  delivered_at TIMESTAMPTZ,
  provider_message_id TEXT,
  ok BOOLEAN NOT NULL,
  error TEXT,
  cost_pkr NUMERIC(10,4)                     -- for SMS / WhatsApp accounting
);

CREATE TABLE whatsapp_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID,                            -- NULL = platform-default
  template_key TEXT NOT NULL,
  language TEXT NOT NULL,                    -- 'en' or 'ur'
  meta_template_name TEXT NOT NULL,          -- as approved with Meta
  meta_template_status TEXT NOT NULL,        -- 'approved'|'pending'|'rejected'
  variables_schema JSONB NOT NULL,           -- which placeholders the template expects
  preview TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, template_key, language)
);

CREATE TABLE whatsapp_notification_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  recipient_phone TEXT NOT NULL,
  template_key TEXT NOT NULL,
  variables JSONB NOT NULL,
  meta_message_id TEXT,
  status TEXT NOT NULL CHECK (status IN ('queued','sent','delivered','read','failed')),
  failure_code TEXT,
  failure_reason TEXT,
  sent_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  read_at TIMESTAMPTZ,
  cost_pkr NUMERIC(10,4)
);
```

## 17.3 Pipeline

1. Domain code calls `NotificationService.dispatch({event_key, severity, recipients, data, locale_aware_strings})`.
2. The service inserts `notifications` rows (one per recipient).
3. Same DB transaction inserts an `event_outbox` row → emits `notification:new` to the in-app channel.
4. A BullMQ job per (notification, channel) is enqueued for non-in-app channels:
   - **Push**: `mobile-push` queue → Expo Push API.
   - **WhatsApp**: `whatsapp-send` queue → Meta Cloud API; uses an approved template; falls back to SMS if delivery fails (configurable).
   - **SMS**: `sms-send` queue → provider per `SMS_PROVIDER`.
   - **Email**: `email-send` queue → Resend.
5. Each job records to `notification_dispatch_logs`.
6. Critical-severity notifications bypass quiet hours and force `push + whatsapp + sms` regardless of preference (with one channel deduped if user lacks the destination).

## 17.4 Recipient Resolution

- If `recipient_user_id` is set, deliver to that user via their preferences.
- If `recipient_role_key` is set, fan out to every user with that role within the same tenant (and outlet scope when the event is outlet-bound).
- Some events have hard recipients (e.g., `branch:offline` always notifies the tenant owner regardless of preference; `device:revoked` always notifies super admin).

## 17.5 Event → Notification Catalog

For each event below: trigger condition, recipients, default channels, severity, English + Urdu template keys, quiet-hours bypass, deep link.

| Event | Recipients | Default channels | Severity | Template (en/ur) | Bypass quiet | Deep link |
|---|---|---|---|---|---|---|
| `branch:offline` | owner; superadmin (>10m) | push + whatsapp + email | critical | `branch_offline` | yes | `/branches/:outlet_id` |
| `branch:online` | owner | in_app + push | info | `branch_online` | no | `/branches/:outlet_id` |
| `cash_drawer:unauthorized_open` | owner, manager | push + whatsapp + sms | critical | `cash_drawer_unauthorized` | yes | `/orders?event_id=:id` |
| `cash_variance:over_threshold` | owner, manager | push + whatsapp | warning | `cash_variance_over` | yes | `/shifts/:id` |
| `large_discount:applied` | owner | push | warning | `large_discount` | configurable | `/orders/:id` |
| `high_void_rate:detected` | owner, manager | push + email | warning | `high_void_rate` | configurable | `/reports/finance.void_refund` |
| `void:requested` | manager (in outlet) | in_app + push | warning | `void_requested` | no | (POS approval modal) |
| `void:approved` | requesting cashier device | in_app | info | `void_approved` | no | (POS) |
| `low_stock:alert` | manager, store role | in_app + push | warning | `low_stock` | configurable | `/inventory/items/:id` |
| `fbr:rejected` | owner, manager | push + email | warning | `fbr_rejected` | no | `/compliance` |
| `fbr:abandoned` | owner | push + whatsapp + email | danger | `fbr_abandoned` | yes | `/compliance` |
| `subscription:past_due` | owner | push + whatsapp + email | danger | `subscription_past_due` | yes | `/settings/billing` |
| `subscription:trial_ending` | owner | email + in_app | info | `trial_ending` | no | `/settings/billing` |
| `support_ticket:replied` | ticket creator | in_app + email | info | `ticket_replied` | no | `/support/:id` |
| `report:scheduled_ready` | scheduler | email | info | `scheduled_report_ready` | no | (R2 link) |
| `delivery:cod_variance` | manager | push + in_app | warning | `cod_variance` | configurable | `/delivery/cod/:id` |
| `delivery:order_received` (3rd party) | manager | in_app | info | `delivery_order_received` | no | `/orders/:id` |
| `device:revoked` | the device user; superadmin | push + email; superadmin web | danger | `device_revoked` | yes | `/devices/:id` |
| `app_version:minimum_required_changed` | all owners | push + email | warning | `app_minimum_required` | no | (in-app update flow) |
| `kitchen:sla:breach` | manager | in_app | warning | `kitchen_sla_breach` | configurable | `/kitchen` |
| `staff:blocked` | the blocked user (if logged in) | in_app | info | `you_were_blocked` | no | (forced logout) |
| `partner_profit:report_finalized` (B) | each partner | email + in_app | info | `partner_profit_finalized` | no | `/reports/finance.partner_profit` |
| `franchise_royalty:invoice_issued` (C) | franchisee | email + whatsapp + in_app | info | `franchise_royalty_issued` | no | `/billing/royalty/:id` |

All templates are bilingual; the recipient's `users.preferred_locale` selects which to send. Non-template-driven channels (in-app) embed both fields and the UI picks at render time.

## 17.6 Throttling & Deduplication

- A 60-second cooldown per `(recipient_user_id, event_key, resource_id)` prevents flapping (e.g., a branch repeatedly toggling offline).
- Aggregation: if more than 5 events of the same type fire within 5 minutes for the same recipient, the system collapses them into a digest notification ("5 SLA breaches in the last 5 minutes…").
- Critical events ignore throttling.

## 17.7 Test Endpoint

`POST /api/v1/notifications/test` lets owners verify their channel chain by triggering a benign payload across all configured channels. Result page displays per-channel delivery latency.

---

# PART 18 — TESTING STRATEGY

The testing pyramid: many unit tests, fewer integration tests, fewer E2E, and focused performance + security suites. Goal: every release passes the full battery in under 25 minutes in CI.

## 18.0 Toolbox

- **Vitest 1.6** — unit tests (workspace mode picks up every package).
- **Playwright 1.45** — E2E for web dashboard and Electron POS (Electron supported natively).
- **k6 0.50** — load tests, scenarios as JS files committed under `tests/load/`.
- **Testcontainers** — spin up real Postgres 16 and Redis 7 for integration tests.
- **MSW (Mock Service Worker)** — mock external APIs (FBR, JazzCash, Foodpanda, Meta WhatsApp).
- **`@axe-core/playwright`** — accessibility checks per page.
- **`zaproxy`** OWASP ZAP baseline scan in CI for the dashboard.
- **Custom RLS test runner** in `packages/db/tests/rls.test.ts` (Part 3.3).

## 18.1 Unit Tests

Mandatory areas:
- **RBAC matrix**: every role × every permission × every relevant resource scope; expected `can()` outcome asserted from a fixture matrix in `packages/auth/tests/can.matrix.test.ts`.
- **Tax calculation**:
  - GST + service charge + discount in every order: line-by-line and rounding behavior under each `rounding_strategy`.
  - FBR payload builder: known order → expected JSON snapshot.
  - Provincial differences (PRA vs SRB) on the same order.
- **Inventory deduction**:
  - Recipe explosion: combos, variants, modifiers.
  - FIFO batch consumption across multiple batches.
  - Weighted-average update on goods receipt.
  - Reversal on refund/return symmetry: `sum(consumed) + sum(reversed) == 0` per item per refunded order.
- **Order totals**: subtotal, discount allocation across lines, tax base, totals — fuzz tested with 10k random orders for invariants (`subtotal - discount + gst + service == grand_total ± rounding_unit`).
- **Sync conflict resolution**: deterministic outcome per (table, scenario); table-driven test cases for every entry in Part 5.4.
- **HLC**: monotonicity, observe-then-tick correctness, never decreases.
- **JWT**: signature validation, expiry, audience, issuer mismatch all rejected.
- **License key**: generation → hash lookup → checksum verify → activation race (two activations of same key — second must lose).
- **Permission middleware**: requests without `tenant_id` claim fail; cross-tenant tokens fail.
- **Reports engine**: every report's pure functions (totals, formatting, offline-day flagging) tested without DB.
- **Notification recipient resolution**: role/outlet/recipient logic.

Coverage gate: 85% statement coverage on `packages/*` and `apps/api/src`. Lower bar for `apps/web-dashboard` (60%, mostly UI) and `apps/pos-desktop` (75% of main process; renderer covered by E2E).

## 18.2 Integration Tests

Run in CI with Testcontainers spawning real Postgres + Redis. Each suite resets schema via `drizzle-kit push` then seeds fixtures.

- **Complete order lifecycle**: create order → add items → print kitchen → mark items ready → take payment → FBR submission (mock) → receipt printed → inventory deducted → audit log entries present.
- **FBR mock submission**: MSW handler simulates 200/4xx/5xx/timeout; assert state transitions in `fiscal_invoices` and queue retries.
- **Sync engine**: a fake "offline" device (separate SQLite file) creates 500 records over 3 days; reconnect; assert 100% sync, no duplicates, conflict resolution decisions match policy table.
- **Payment flows**: each method (cash/card/JazzCash/Easypaisa/SadaPay/split/due tab) end-to-end with mocked provider webhooks.
- **Tenant provisioning**: super admin creates client → every seeded row exists → license key works → first login flips status.
- **Architecture C menu push**: HQ publishes → franchisee outlets receive → PoS apps refresh after `menu:updated`.
- **Discount + override**: cashier requests discount above threshold; manager approves via PIN-override; logs match.
- **Shift hour enforcement (server side)**: clock-shifted requests still rejected per PKT.
- **Branch offline detection**: simulate heartbeat gaps; assert `branch_online_status`, notifications, super admin alert at 10 min.
- **Theme update**: super admin changes; WebSocket received; `/api/v1/theme/effective` reflects.

## 18.3 Load Tests (k6)

Scenarios under `tests/load/`:

1. **Friday rush**: 50 concurrent virtual users (cashiers across 10 outlets) creating an order every 3 s for 5 minutes. Assert p95 `POST /orders` < 400 ms and 0 errors.
2. **Multi-branch reconnect storm**: 1000 concurrent `POST /sync/push` requests (200 records each) over 60 s. Assert p95 < 2 s, 0 duplicate inserts, queue drains within 5 minutes.
3. **Reports under load**: 10 concurrent users running heavy `sales.itemized` over 30-day range while Friday rush runs. Reports p95 < 8 s; transactional p95 unchanged.
4. **Heartbeat fan-in**: 5000 devices heartbeating every 60 s. Assert API and Redis steady-state CPU < 70%.
5. **WebSocket fan-out**: 200 dashboards subscribed; 100 events/s emitted; assert delivery latency p95 < 250 ms.

Thresholds enforced via k6 `thresholds:` config; failing thresholds fail the CI job. Results uploaded to a Grafana datasource.

## 18.4 E2E Tests (Playwright)

Web dashboard:
- Owner login (phone OTP path mocked via test-only endpoint).
- Create menu item with image upload.
- Run a Sales Summary report and export CSV.
- Approve a void from the queue.
- Block and unblock a user.
- Toggle a feature flag (super admin).

Electron POS:
- PIN login.
- Open business day with float.
- Build a 5-item dine-in order with modifiers, save, print kitchen.
- Take cash payment; verify drawer opened event.
- Hold an order, recall it.
- Trigger a shift-hour-out attempt; verify rejection; manager override; succeed.
- Force offline; create 10 orders; reconnect; verify all synced.

KDS:
- New ticket received; mark item in-progress; bump; recall.
- Station filter excludes other-station items.

Playwright runs in CI on Ubuntu (web), Windows runner (Electron), and on a real Android emulator for mobile smoke tests.

## 18.5 Security Tests

- **Cross-tenant access** (Part 3.3 RLS suite): must always pass; included in unit/integration tier.
- **PIN brute force**: 6 attempts; assert lockout; assert sync flag set so cloud locks user.
- **JWT manipulation**: alter `tenant_id` claim, alter `role_keys`, expired token, wrong audience, `none` algorithm — all rejected.
- **SQL injection**: classic payloads on every searchable parameter; expected behavior is parameterized rejection.
- **License key forgery**: invalid checksum rejected; replay activation rejected.
- **CORS**: requests from non-allowlisted origins rejected.
- **Webhook signature**: tamper with body; signature mismatch → 401.
- **Idempotency replay**: same `X-Idempotency-Key` returns same response and does not insert again.
- **OWASP ZAP baseline**: scheduled weekly against staging; any new high finding fails the cron.
- **Dependency audit**: `pnpm audit --prod` and `npm audit signatures`; high/critical fail the pipeline.
- **Sandbox test for Electron**: an automated Playwright check launches the app and asserts `window.require` is undefined, `window.process` is undefined, and `window.pos` is the only injected bridge.

## 18.6 Offline Tests (the make-or-break suite)

Dedicated `tests/offline/` Playwright + custom harness:

1. **3-day offline simulation**:
   - Boot a fresh Electron POS instance.
   - Network blocked at the OS level via `proxy_pac` returning DIRECT-to-loopback.
   - Script creates 500 orders over simulated 72 hours (clock manipulation in the test harness; production clock-skew detection still applies because the harness sets server clock too).
   - Network restored.
   - Assert: every order present in cloud DB; 0 duplicates (`SELECT id, count(*) ... HAVING count(*) > 1` returns 0); inventory deductions match expected; FBR queue drains.
2. **Clock skew**: device clock set 30 min ahead; create orders; reconnect; assert HLC-corrected order timestamps in reports use server time, not device time.
3. **Partial sync**: kill the network mid-batch (after 50 of 100 records); reconnect; assert idempotency dedupe; no record loss.
4. **Mid-payment crash**: kill the Electron renderer during payment processing; restart; assert order is recoverable in correct status (`open` if payment not committed; `paid` if it was).
5. **Local DB corruption**: corrupt 200 random bytes in `pos.db`; restart app; assert recovery wizard runs; no orders lost beyond the corrupted segment.
6. **3-day FBR outage**: FBR returns 503 for 72 hours; queue grows; on recovery, 100% submitted; abandoned count = 0 unless explicit owner action.

Offline suite is mandatory before any release tagged `stable`.

## 18.7 CI Pipeline (summary; full YAML in Part 19)

Stages in order:
1. Setup + cache (pnpm).
2. Type-check (Turborepo `tsc --noEmit`).
3. Lint (ESLint + Prettier check).
4. Unit tests (Vitest, all packages).
5. Integration tests (Testcontainers).
6. RLS / security suite.
7. Build (Turborepo).
8. E2E web (Playwright, Ubuntu).
9. E2E POS (Playwright, Windows runner).
10. Load smoke (k6 short scenario; full nightly).
11. Offline smoke (subset; full nightly).
12. Coverage upload.
13. Docker image build + push.
14. Deploy to staging.
15. Smoke tests against staging.

Long-running suites (`load`, `offline`, `zap-full`) run nightly on `main` and on demand via labelled MRs (`run:load`, `run:offline`).

---

# PART 19 — DEPLOYMENT & DEVOPS

## 19.1 Docker Configuration

### Local development — `infra/compose/docker-compose.yml`

```yaml
version: "3.9"
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: pos
      POSTGRES_PASSWORD: dev
      POSTGRES_DB: pos
    command: ["postgres", "-c", "shared_preload_libraries=pg_stat_statements", "-c", "max_connections=200"]
    ports: ["5432:5432"]
    volumes:
      - pgdata:/var/lib/postgresql/data
      - ./init/01-extensions.sql:/docker-entrypoint-initdb.d/01-extensions.sql:ro
  pgbouncer:
    image: edoburu/pgbouncer:1.22.0
    environment:
      DATABASE_URL: postgres://pos:dev@postgres:5432/pos
      POOL_MODE: transaction
      MAX_CLIENT_CONN: 1000
      DEFAULT_POOL_SIZE: 25
    depends_on: [postgres]
    ports: ["6432:6432"]
  redis:
    image: redis:7.2-alpine
    command: ["redis-server", "--maxmemory", "512mb", "--maxmemory-policy", "allkeys-lru"]
    ports: ["6379:6379"]
  minio:
    image: minio/minio:latest
    command: server /data --console-address ":9001"
    environment: { MINIO_ROOT_USER: dev, MINIO_ROOT_PASSWORD: devsecret123 }
    ports: ["9000:9000", "9001:9001"]
    volumes: ["miniodata:/data"]
  api:
    build: { context: ../.., dockerfile: infra/docker/api.Dockerfile, target: dev }
    env_file: ../../.env
    depends_on: [pgbouncer, redis, minio]
    ports: ["4000:4000"]
    volumes: ["../../:/workspace"]
  superadmin-api:
    build: { context: ../.., dockerfile: infra/docker/superadmin-api.Dockerfile, target: dev }
    env_file: ../../.env
    depends_on: [pgbouncer, redis]
    ports: ["4001:4001"]
  worker:
    build: { context: ../.., dockerfile: infra/docker/worker.Dockerfile, target: dev }
    env_file: ../../.env
    depends_on: [pgbouncer, redis]
  web-dashboard:
    build: { context: ../.., dockerfile: infra/docker/web.Dockerfile, target: dev }
    env_file: ../../.env
    ports: ["3000:3000"]
  superadmin-web:
    build: { context: ../.., dockerfile: infra/docker/superadmin-web.Dockerfile, target: dev }
    env_file: ../../.env
    ports: ["3001:3000"]
  caddy:
    image: caddy:2.8-alpine
    ports: ["80:80", "443:443"]
    volumes:
      - ../caddy/Caddyfile:/etc/caddy/Caddyfile:ro
      - caddydata:/data
      - caddyconfig:/config
volumes: { pgdata:, miniodata:, caddydata:, caddyconfig: }
```

### Production Dockerfile pattern (multi-stage, distroless)

```dockerfile
# infra/docker/api.Dockerfile
FROM node:20-alpine AS deps
WORKDIR /workspace
RUN corepack enable
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml turbo.json ./
COPY apps/api/package.json apps/api/
COPY packages/ packages/
RUN pnpm install --frozen-lockfile

FROM node:20-alpine AS build
WORKDIR /workspace
RUN corepack enable
COPY --from=deps /workspace /workspace
COPY . .
RUN pnpm --filter=@apps/api build
RUN pnpm deploy --filter=@apps/api --prod /out

FROM gcr.io/distroless/nodejs20-debian12 AS dev
WORKDIR /app
COPY --from=build /out /app
ENV NODE_ENV=production
EXPOSE 4000
USER nonroot:nonroot
CMD ["dist/server.js"]
```

**Image-size budget**: API and superadmin-api images < 200 MB. Worker < 220 MB. Web dashboards < 250 MB (includes the .next standalone). Verified by a CI step that fails on overflow.

### Caddyfile

```caddy
api.posplatform.pk {
  encode zstd gzip
  header { Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" }
  reverse_proxy api:4000 {
    health_uri /health
    health_interval 10s
  }
}
admin.posplatform.pk {
  @allowed remote_ip 203.0.113.10/32 198.51.100.0/24
  handle @allowed { reverse_proxy superadmin-api:4001 }
  respond 403
}
app.posplatform.pk { reverse_proxy web-dashboard:3000 }
adminapp.posplatform.pk {
  @allowed remote_ip 203.0.113.10/32 198.51.100.0/24
  handle @allowed { reverse_proxy superadmin-web:3000 }
  respond 403
}
updates.posplatform.pk {
  reverse_proxy r2-cdn-shim:8080
  header Cache-Control "public, max-age=300"
}
```

## 19.2 Production Infrastructure

### Server sizing (MVP → ~50 tenants)

| Role | Hetzner SKU | vCPU | RAM | Notes |
|---|---|---|---|---|
| App host (api + superadmin-api + worker + caddy) | CCX23 | 4 | 16 GB | Co-located via Docker Compose; systemd unit `pos.service` |
| Postgres primary | CCX13 | 2 | 8 GB | Dedicated; `shared_buffers=2GB`, `effective_cache_size=6GB` |
| Postgres replica | CCX13 | 2 | 8 GB | Streaming replication; reports route here |
| Redis | CX22 | 2 | 4 GB | Single instance; AOF on, fsync everysec |
| Backup runner (cron) | CX11 | 1 | 2 GB | wal-g + nightly base backups |

Total hardware ~€80/month at MVP. Vertical scale first (CCX33 → CCX43); migrate Postgres to managed (Crunchy or Aiven on Hetzner) once ≥50 tenants.

### Backups

- **Postgres**: `pg_basebackup` nightly to R2 (`pos-backups/postgres/<YYYY-MM-DD>/`), retention 30 days. WAL archived every 60 s via `wal-g wal-push`. RPO ≤5 min, RTO ≤1 h. Restore drill monthly.
- **POS local DBs**: 6-hour SQLCipher snapshot on disk; 24-hour upload to R2 (when online). Retain 30 days.
- **R2 buckets**: object versioning enabled; lifecycle rule deletes non-current versions after 30 days.
- **Audit log cold storage**: detached partitions ≥ 24 months old exported to `pos-backups/audit-cold/` and signed (Part 13.3).

### Read replica

- Streaming replication, lag alert at >5 s.
- `DATABASE_REPLICA_URL` is consumed only by the reports engine and selected dashboard read paths (settings, KPIs).
- Failover path: promote replica via `pg_promote()`; manual runbook with documented DNS update.

### Redis

- Single instance at MVP (cluster overhead unjustified for cache + queues at this scale).
- AOF persistence with `appendfsync everysec`; RDB snapshot every 6 h to R2.
- Eviction policy: `allkeys-lru` for cache keys (`menu:*`, `flag:*`); BullMQ keys are exempt (separate Redis logical DB index 1, `noeviction`).
- Re-evaluate at ≥ 100 tenants or sustained CPU > 70%.

### Network & boundaries

- Public boundary: Cloudflare → Caddy → services. Only 80/443 publicly reachable; 22 only from Bastion (separate small node, key-only).
- Internal: Hetzner private network; services bound to private IPs; no service publishes a public port directly (Caddy only).
- Outbound egress allowlist (firewall): FBR/PRA endpoints, Foodpanda/Careem/Cheetay, JazzCash/Easypaisa/SadaPay/RAAST, Meta WhatsApp, Resend, Sentry, BetterStack, Cloudflare R2, Expo, GitHub (for actions). Anything else blocked.

## 19.3 CI/CD Pipeline (GitHub Actions)

### Reusable workflow `infra/github-actions/deploy.yml`

```yaml
name: deploy
on:
  workflow_call:
    inputs:
      environment: { type: string, required: true }   # staging|production
      ref: { type: string, required: false }
    secrets:
      DOPPLER_TOKEN_STAGING:    { required: true }
      DOPPLER_TOKEN_PRODUCTION: { required: true }
      SSH_PRIVATE_KEY:          { required: true }
      GHCR_TOKEN:               { required: true }
concurrency: { group: deploy-${{ inputs.environment }}, cancel-in-progress: false }
jobs:
  build_and_test:
    runs-on: ubuntu-24.04
    steps:
      - uses: actions/checkout@v4
        with: { ref: ${{ inputs.ref }} }
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - run: pnpm turbo run typecheck lint test --concurrency=4
      - run: pnpm turbo run build --concurrency=4
      - name: Coverage report
        uses: codecov/codecov-action@v4
  build_images:
    needs: build_and_test
    runs-on: ubuntu-24.04
    permissions: { packages: write }
    strategy:
      matrix:
        service: [api, superadmin-api, worker, web-dashboard, superadmin-web]
    steps:
      - uses: actions/checkout@v4
      - uses: docker/setup-buildx-action@v3
      - uses: docker/login-action@v3
        with: { registry: ghcr.io, username: ${{ github.actor }}, password: ${{ secrets.GHCR_TOKEN }} }
      - uses: docker/build-push-action@v5
        with:
          context: .
          file: infra/docker/${{ matrix.service }}.Dockerfile
          push: true
          tags: ghcr.io/posplatform/${{ matrix.service }}:${{ github.sha }},ghcr.io/posplatform/${{ matrix.service }}:${{ inputs.environment }}
          cache-from: type=gha
          cache-to:   type=gha,mode=max
  e2e:
    needs: build_images
    runs-on: ubuntu-24.04
    services:
      postgres: { image: postgres:16, env: { POSTGRES_PASSWORD: dev, POSTGRES_DB: pos }, ports: ["5432:5432"] }
      redis:    { image: redis:7.2, ports: ["6379:6379"] }
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - run: pnpm install --frozen-lockfile
      - run: pnpm --filter=@apps/api migrate:test
      - run: pnpm --filter=tests/e2e-web exec playwright install --with-deps
      - run: pnpm --filter=tests/e2e-web test
  e2e_pos:
    needs: build_images
    runs-on: windows-2022
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - run: pnpm install --frozen-lockfile
      - run: pnpm --filter=tests/e2e-pos test
  deploy:
    needs: [e2e, e2e_pos]
    runs-on: ubuntu-24.04
    environment: ${{ inputs.environment }}
    steps:
      - uses: actions/checkout@v4
      - uses: webfactory/ssh-agent@v0.9.0
        with: { ssh-private-key: ${{ secrets.SSH_PRIVATE_KEY }} }
      - name: Pull and deploy
        run: |
          ssh deploy@${{ inputs.environment == 'production' && 'prod-host' || 'staging-host' }} <<EOF
            cd /srv/pos
            export DOPPLER_TOKEN=${{ inputs.environment == 'production' && secrets.DOPPLER_TOKEN_PRODUCTION || secrets.DOPPLER_TOKEN_STAGING }}
            doppler secrets download --no-file --format=env > .env
            docker compose pull
            docker compose up -d --remove-orphans
            docker image prune -f
          EOF
      - name: Smoke tests
        run: pnpm --filter=tests/smoke run smoke -- --env=${{ inputs.environment }}
  rollback_on_failure:
    needs: deploy
    if: failure()
    runs-on: ubuntu-24.04
    steps:
      - uses: webfactory/ssh-agent@v0.9.0
        with: { ssh-private-key: ${{ secrets.SSH_PRIVATE_KEY }} }
      - run: |
          ssh deploy@${{ inputs.environment == 'production' && 'prod-host' || 'staging-host' }} 'cd /srv/pos && ./rollback.sh'
```

Driver workflows:

- `.github/workflows/staging.yml` triggers on push to `main`, calls `deploy.yml` with `environment: staging`.
- `.github/workflows/production.yml` triggers on `release` (or manual `workflow_dispatch`) and requires the `production` GitHub Environment, which has a manual approval reviewer.

### Image promotion

- Images are tagged with both the git SHA and the environment label.
- Promotion = retagging staging-tested SHA as `production`.
- Forbid skipping staging: a check ensures the SHA being deployed to production has a `staging` tag in GHCR.

### Rollback

`/srv/pos/rollback.sh` on each host:
```bash
#!/usr/bin/env bash
set -euo pipefail
prev=$(cat /srv/pos/.previous_sha)
doppler secrets download --no-file --format=env > .env
sed -i "s|:[a-f0-9]\{40\}|:${prev}|g" docker-compose.yml
docker compose pull
docker compose up -d --remove-orphans
```

The deploy step writes the SHA being replaced into `.previous_sha` before swapping. Manual rollback equivalent: `gh workflow run rollback.yml -f environment=production`.

## 19.4 Database Migration Strategy

- **Tool**: Drizzle Kit. Migrations live under `packages/db/migrations/<timestamp>__<name>.sql`. Hand-edit only for RLS policies, custom indexes, and partition management.
- **Additive-only rule**: every migration adds; never drops or renames in a single step. Renames are split across two releases (add new column → backfill → cut over → drop in next release).
- **Zero-downtime rules**:
  - New columns: nullable or with default; backfill in batches via worker job; only later add `NOT NULL`.
  - Indexes: `CREATE INDEX CONCURRENTLY` (cannot run inside a transaction; migration runner detects and runs out-of-band).
  - Foreign keys: `NOT VALID` first, then `VALIDATE CONSTRAINT` separately.
  - Type changes: add new typed column → dual-write → backfill → cut over.
- **RLS migrations**: a custom Drizzle hook regenerates policies for every tenant-scoped table; the diff is committed to git for review (deterministic output).
- **Pre-deploy migration job**: a one-shot container `pos-migrate` runs `pnpm --filter=@pos/db migrate` against `DATABASE_DIRECT_URL` before the app rolls; deploy aborts on failure.
- **Schema drift check**: nightly job dumps pg schema and diffs against the committed expected schema; non-zero diff alerts on-call.
- **Emergency rollback**: schema rollbacks are dangerous and not automated; the runbook documents per-migration reverse SQL only when necessary, with the rule "prefer forward-fix over rollback".

## 19.5 Monitoring & Alerts

### Sentry

- Per-app DSNs (api, superadmin-api, worker, web, superadmin-web, desktop, mobile).
- Sample rate: 100% errors; 10% performance traces.
- Alert rules: error rate > 1% over 5 min on any endpoint → Slack + PagerDuty.
- Source maps uploaded by CI.

### BetterStack (uptime)

- HTTP checks every 60 s on `/health` for api, superadmin-api, web, superadmin-web, public marketing site.
- Heartbeat checks for the worker (worker pings every 60 s, missed > 3 min alerts).
- SLA target: 99.5% monthly. Public status page at `status.posplatform.pk`.

### Grafana + Prometheus

- Exporters: `node_exporter` on each host; `postgres_exporter` for primary + replica; `redis_exporter`; custom `prom-client` instrumentation in api/worker exposing:
  - HTTP request duration histogram per route.
  - DB connection pool saturation.
  - BullMQ queue depth per queue.
  - Sync queue depth per device (top 50).
  - FBR success rate rolling 1h.
  - Branch online/offline counts.
- Dashboards committed under `infra/grafana/dashboards/*.json`.

### Custom alerts (PromQL)

- API p95 latency > 800 ms for 10 min on any tenant-scoped endpoint.
- DB connection pool saturation > 85% for 5 min.
- Redis memory > 75% for 10 min.
- Sync queue depth > 1000 sustained for 15 min.
- FBR success rate < 95% for 30 min.
- Branch offline > 10 min triggers per-client alert; >50 branches offline simultaneously triggers a platform-wide alert.
- WAL replay lag > 30 s for 5 min.

### Logs

- Loki via Promtail on each host; structured JSON via Pino (`packages/logger`). Always include `tenant_id`, `request_id`, `user_id`, `outlet_id`, `device_id` when available.
- Retention: 30 days hot; 365 days cold (R2-archived).
- PII redaction in the logger sanitizer (Part 13.2).

### On-call

- Two-person rotation; PagerDuty schedule.
- Severity levels documented in `docs/runbooks/oncall.md`. Sev-1 (POS down for any tenant) = 5-minute response.

---

# PART 20 — MVP DEFINITION & DEVELOPMENT ROADMAP

A solo developer with AI assistance is the assumed configuration (per the user). Estimates assume ~6 focused hours/day, with parallel AI implementation of well-specified modules.

## 20.1 MVP — Version 1.0 ("Run one real branch end-to-end")

**Goal**: A single restaurant outlet (single owner, Arch A) can replace its existing system with ours, including FBR submission and inventory deduction.

### Feature checklist

- Tenant provisioning by super admin (Arch A only).
- One brand, one outlet.
- Web dashboard: owner + manager + cashier user roles; menu management; orders monitoring; basic settings; receipt template editor.
- Super admin web: client CRUD; license key generation; feature flag toggles; branch online status; audit log viewer; theme.
- POS desktop (Electron): login, business day open/close, dine-in/takeaway/delivery order flow, hold/release, payment (cash + card + JazzCash), receipt printing, kitchen ticket printing (printers only at MVP, not KDS), shift close with cash variance.
- Offline-first sync engine with HLC, idempotency, conflict policies, push/pull, heartbeats, branch online/offline detection (Part 5 in full).
- FBR compliance toggle, payload builder, queue, retries, QR-on-receipt (federal only at MVP).
- Inventory + recipe deduction (FIFO + WAVG), purchase orders, vendor ledger, stock issue/return/adjust/waste.
- Reports (subset for MVP): A1 sales summary, A5 hourly, A10 date-wise, A12 order-type-wise, B1 all bills, B4 date sale, B5 cashier-wise, D1 cash report, D2 daily cash book, D6 void/refund, D9 expense, F1 stock, F3 item consume, F4 product cost, J1 FBR compliance.
- Notifications: in-app + email; critical events to email until WhatsApp template approval lands.
- Audit logs (full).
- RLS multi-tenancy (full).
- Theme + dark/light/system + Pakistan-first UX.

### Database tables required

All Part 2 sections except: ownership Arch B/C tables (owners only Arch A row), partner/franchise tables, loyalty domain, review domain, third_party_*. Everything in Compliance, Inventory, Money, Order, Menu, Sync, Hardware, Theme, Notification, Auth/RBAC, Tenant, Business Day, Floor & Table, Super Admin domains is required.

### API endpoints required

All Part 6 sections **except**: Loyalty/Reviews (6.10), Delivery third-party webhooks within 6.9, Architecture-C menu push (kept feature-flagged off), partner profit / franchise royalty endpoints. All other endpoints required.

### UI screens required

- POS screens 1–9 (all of Part 7.3), without third-party order intake card.
- Web dashboard: Owner Dashboard, Manager Dashboard, Reports (subset above), Menu, Users, Settings (general/tax/payments/receipts/FBR/theme/notifications/reports), Orders, Inventory, Compliance, Audit logs.
- Super admin web: Clients, Client detail, License keys, Branch fleet, Audit logs platform-wide, App versions, Theme.

### Estimated effort

With AI-assisted scaffolding and the spec already written:
- Database + RLS + tenant provisioning: 1 week.
- Auth + RBAC + license keys + device activation: 1 week.
- Sync engine + offline POS skeleton: 2 weeks.
- Order + payment + kitchen printing pipeline: 2 weeks.
- FBR module + receipt template engine: 1 week.
- Inventory + recipes + supply chain: 1.5 weeks.
- Reports MVP subset + scheduled reports: 1 week.
- Web dashboard + super admin web: 2 weeks.
- Hardening, E2E tests, offline tests, security review: 1.5 weeks.
- **Total MVP**: ~13 weeks (~3 months).

### Risks / dependencies

- FBR sandbox onboarding can take weeks; start day 1.
- Code-signing EV cert lead time (1–3 weeks); start day 1.
- Meta WhatsApp business account verification (~1–2 weeks for first template approvals); not on MVP critical path.
- JazzCash merchant onboarding; needed by week 6.

## 20.2 Version 1.5 — Multi-Branch + Inventory Maturity (~+5 weeks after MVP)

**Theme**: support a tenant with 3–5 outlets reliably.

### Additions

- Multi-outlet UI: outlet switcher, multi-outlet consolidated reports, offline-day flagging in cross-outlet reports.
- KDS desktop app (Electron variant in `apps/kds-desktop`) with audio cues, station filters, RECALL.
- Tables module fully wired (sections, transfers, merges, splits) on POS and dashboard.
- Provincial tax authority adapter (PRA, SRB; KPRA/BRA stubs).
- Bank deposit + petty cash modules + reports D8, D10.
- Reports A2, A3, A4, A6–A9, A11, A13, B2, B3, B6, B7, B8, C1–C5, D3, D4, D5, D7, F2, F5, F6, F7, F8, F9, K1, K2.
- Mobile app v1: Home, Orders, Void approval, Reports (mobile-optimized subset), Branches, Notifications, Settings.
- Push notifications via Expo + FCM/APNs.
- WhatsApp critical-alert templates approved and live.
- Kitchen routing rules editor + per-station target prep times.
- Customer-facing display PWA.
- Sale return module with FBR credit-note linkage.

### Database changes

- Activate provincial tax authorities (`outlet_tax_authorities` enabled with PRA/SRB rows).
- Notification preferences per user populated for push tokens.
- Multi-outlet KPI materialized view `mv_daily_outlet_kpis` deployed.

### Estimated effort: ~5 weeks.

### Risks

- KDS thermal printer/network printer pairing can be hardware-finicky; allow 1 week buffer.
- Apple App Store review can stall mobile launch; mitigate with TestFlight beta first.

## 20.3 Version 2.0 — Full Franchise Support (~+6 weeks after 1.5)

**Theme**: enable Architecture C clients (Pakistani franchise brands) end-to-end.

### Additions

- Activate all Arch C tables: `brand_hq`, `franchise_owners`, `franchise_agreements`, `franchise_royalty_invoices`, `hq_visibility_rules`.
- HQ dashboard role + permissions + visibility rule editor.
- Menu push to branches (manual, auto-on-publish, scheduled).
- Royalty invoice generation worker + report D12.
- Franchisee-scoped reports with HQ aggregate views.
- Inter-outlet transfer with full inventory accounting.
- Architecture-aware role toggling UI (owner can disable roles per their architecture).

### Database changes

- Roll out `hq_visibility_rules` defaults during provisioning for Arch C clients.
- Add `menu_versions.published_to_outlets` materialized snapshot for HQ push tracking.

### Estimated effort: ~6 weeks.

### Risks

- Royalty calculation differences across agreements require flexible formulas; add a `custom_formula JSONB` engine with a tested DSL.
- HQ visibility rule escapes (data leakage) demand extra RLS test coverage.

## 20.4 Version 2.5 — Third-Party + Wallets (~+5 weeks after 2.0)

**Theme**: integrate Pakistani delivery and payment ecosystems live.

### Additions

- Foodpanda, Careem, Cheetay webhooks and outbound status callbacks.
- Third-party item mapping UI.
- Commission tracking + weekly settlement reconciliation upload.
- JazzCash + Easypaisa + SadaPay + RAAST live integrations + webhooks.
- WhatsApp campaign sender (with opt-in compliance).
- Reports G1, G2, H2 (campaign redemption).
- Partner profit reports activation (Arch B clients).

### Database changes

- `third_party_*` tables fully populated.
- `loyalty_*` tables present but feature-flagged off until 3.0.

### Estimated effort: ~5 weeks.

### Risks

- Each partner API has rate limits and approval timelines; start partner onboarding 6 weeks in advance.
- COD reconciliation edge cases (Foodpanda settlement) require finance team input.

## 20.5 Version 3.0 — Loyalty + Reviews + Advanced Analytics (~+6 weeks after 2.5)

**Theme**: customer engagement and analytical depth.

### Additions

- Loyalty programs, tiers, rewards, earn/redeem flows.
- Marketing campaigns (segments, schedules, attribution).
- Review forms, responses, analytics (reports I1–I4).
- Hourly KPI tracking with anomaly detection (z-score on 14-day baseline).
- COGS + gross margin dashboards with drill-down.
- Customer 360 page (orders, loyalty balance, reviews, lifetime value).
- Compliance gap report J4 + retroactive audit export bundle (signed).

### Database changes

- Loyalty + review domain enabled.
- Customer behavioral aggregates materialized view `mv_customer_lifetime`.

### Estimated effort: ~6 weeks.

### Cumulative timeline

| Version | Cumulative weeks |
|---|---|
| 1.0 MVP | 13 |
| 1.5 | 18 |
| 2.0 | 24 |
| 2.5 | 29 |
| 3.0 | 35 |

~ 8–9 months from start to v3.0 with disciplined scope.

## 20.6 Cross-Cutting Quality Gates Per Release

Every version must pass before tagging stable:
- Coverage gate (Part 18.1).
- RLS suite green.
- 3-day offline simulation green (Part 18.6).
- k6 Friday-rush scenario green.
- OWASP ZAP baseline clean.
- Manual UAT checklist signed (POS, dashboard, mobile if applicable).
- Migrations tested forward against a copy of production data.
- Runbooks updated for any new module.

## 20.7 What is intentionally NOT in the roadmap

- Multi-currency. Pakistan-only PKR locks a column today.
- iOS POS terminal app. Windows is the dominant counter PC; Android tablets can run the dashboard PWA only at MVP.
- Self-service marketing site automation (sales-led at MVP).
- Plugin marketplace. Architecture supports it but UI deferred.
- Public REST API for third-party developers. The internal API is private; opening it is a v4+ decision.

---

# PART 21 — LICENSING & LEGAL

## 21.1 Open-Source Licenses Used

All dependencies inventoried in a CI-generated `LICENSES.md` via `pnpm licenses list --prod`. The source-of-truth list of major dependencies and their licenses:

| Component | License | Notes |
|---|---|---|
| Node.js | MIT-style | Permissive |
| TypeScript | Apache-2.0 | Permissive |
| Next.js | MIT | Permissive |
| React, React Native, React DOM | MIT | Permissive |
| Electron | MIT | Permissive |
| Expo SDK | MIT | Permissive |
| Fastify | MIT | Permissive |
| Drizzle ORM, Drizzle Kit | Apache-2.0 | Permissive |
| Zod | MIT | Permissive |
| Tailwind CSS | MIT | Permissive |
| Radix UI primitives | MIT | Permissive |
| Lucide icons | ISC | Permissive |
| Inter font | OFL-1.1 | Open Font License |
| Noto Nastaliq Urdu | OFL-1.1 | Open Font License |
| PostgreSQL | PostgreSQL License | Permissive (BSD-like) |
| Redis (BSD versions) | BSD-3-Clause | We pin a BSD-licensed version (≤ 7.2). Newer SSPL versions must be avoided; alternative: Valkey (BSD). |
| SQLCipher | BSD-style | Permissive (Zetetic) |
| `better-sqlite3` | MIT | Permissive |
| BullMQ | MIT | Permissive |
| Socket.io | MIT | Permissive |
| `node-thermal-printer` | MIT | Permissive |
| Caddy | Apache-2.0 | Permissive |
| Sentry SDKs | MIT | Permissive |
| Playwright, Vitest, k6 | Apache-2.0 / MIT | Permissive (k6 AGPL-3 — only used as a CLI in CI; not embedded) |
| ESLint, Prettier | MIT | Permissive |
| date-fns, date-fns-tz | MIT | Permissive |
| qrcode | MIT | Permissive |
| Recharts | MIT | Permissive |
| TanStack Query, TanStack Table | MIT | Permissive |

**GPL / AGPL audit**:
- **k6** is AGPL-3.0 but only invoked as a CLI tool in CI. We do not embed, link, or ship k6 to clients. Use is permitted.
- **No GPL-licensed code is bundled into any shipped binary** (POS desktop, mobile, server containers). A CI license-checker (`license-checker --failOn 'GPL;AGPL;CPAL'`) prevents accidental introduction.
- Fonts under OFL allow embedding/distribution under name preservation conditions; we comply.

## 21.2 Pakistan Legal Requirements

### Pakistan Personal Data Protection (PDPB — Personal Data Protection Bill, current law as enacted)

Compliance checklist:

1. **Lawful basis for processing**: explicit consent for marketing communications; legitimate interest for transactional communications and order fulfillment.
2. **Data minimization**: store only what's required for operations; customer phone is the only mandatory PII for delivery; CNIC optional unless legally required (e.g., FBR registered buyers).
3. **Purpose limitation**: PII used only for the purpose collected; reuse for marketing requires opt-in.
4. **Storage limitation**: PII retained per the schedule below; deleted/anonymized on expiry.
5. **Security**: encryption at rest (AES-256-GCM), encryption in transit (TLS 1.3), access controls (RBAC), audit logs.
6. **Data subject rights**: access, rectification, erasure, portability — implemented via `data_deletion_requests` and an export endpoint.
7. **Breach notification**: documented procedure to notify affected users and the Authority within 72 hours of confirmation.
8. **Cross-border transfer**: production servers in Hetzner Helsinki; cross-border transfer disclosed in Privacy Policy with safeguards (TLS, encryption, contractual clauses with the provider).
9. **DPO**: company appoints a Data Protection Officer; contact email `dpo@posplatform.pk` published.

### FBR POS Integration legal requirements

- Registered POS service provider with FBR; obtain POS Integration Certificate.
- Each integrated outlet must publish FBR invoice numbers + QR on every receipt during the integration period.
- Maintain digital records for **6 years** (Income Tax Ordinance 2001, sec. 174). Honored via audit log retention + R2 cold storage.
- Real-time submission within the FBR-mandated window (currently same-day reconciliation; we submit synchronously when online).
- Tampering with fiscal records is a criminal offense — our immutable audit + signed export bundles support investigations.
- Provincial: PRA (Punjab), SRB (Sindh), KPRA (KP), BRA (Balochistan), ICT all have analogous integration regimes; toggleable per outlet.

### Data retention schedule

| Data class | Retention |
|---|---|
| Audit logs (financial-relevant) | 6 years (FBR requirement) |
| Audit logs (non-financial) | 5 years |
| Order + payment records | 6 years |
| Customer PII (active customer) | While customer relationship active + 12 months |
| Customer PII (deletion requested) | Anonymized within 30 days; financial records retained with PII redacted |
| Marketing opt-in records | Until withdrawal of consent |
| WhatsApp / SMS / Email logs | 12 months |
| Sentry events | 90 days |
| Application logs (Loki) | 30 days hot, 365 days cold |
| Backups | 30 days (Postgres), 30 days (R2 versioned), 365 days (audit cold) |
| Database snapshots (cold) | 365 days |
| Push tokens | While device active; revoked on logout |

### Customer data rights implementation

- **Access**: `POST /api/v1/customers/:id/export-request` produces a JSON bundle; available at `/api/v1/data-deletion-requests/:id/download` after generation.
- **Erasure**: `POST /api/v1/data-deletion-requests` with reason. A worker:
  1. Anonymizes `customers.name`, `customers.phone`, `customers.cnic`, `delivery_orders.customer_*` to `REDACTED:<hash>` with the original hash kept for fraud-detection joins (one-way).
  2. Removes from marketing audiences immediately.
  3. Preserves financial/order linkage for FBR compliance with PII fields redacted.
  4. Logs to `audit_logs` and notifies the requester on completion.
- **Rectification**: existing `PATCH /api/v1/customers/:id`.
- **Portability**: same export bundle.

### Audit & forensics

The immutable audit trail (Part 13.3) plus the signed export bundles satisfy both Pakistani regulatory expectations and forensic-grade integrity for fraud investigations — directly answering the user's requirement "if any fraud happend i can get the logs of any module by even date and time and all other things like this to make sure i can show them the clients, that this happend and this guy did this".

## 21.3 Your Platform's Legal Documents Required

All documents drafted with Pakistan-licensed counsel; bilingual (English authoritative, Urdu translation provided):

### Terms of Service (clients)

- Definitions, account creation, accepted use.
- Subscription billing, taxes, late payment.
- Service availability disclaimer (paired with the SLA).
- Limitation of liability (capped at fees paid in last 12 months).
- Intellectual property (we own the platform; client owns their data).
- Termination procedures (90-day data export window post-termination).
- Governing law: Pakistan; jurisdiction: courts of Lahore (configurable).

### Privacy Policy

- Categories of personal data collected (clients' staff, customers).
- Purposes and lawful bases.
- Sharing (FBR/PRA, payment partners, delivery partners, communications providers).
- International transfer (Hetzner EU); safeguards.
- Retention schedule (above).
- Subject rights and how to exercise them.
- DPO contact.
- Cookie policy (web dashboard).
- Children's data: not applicable (B2B).

### Acceptable Use Policy

- No use for illegal activities.
- No reverse engineering of the device key system or the audit chain.
- No multi-account abuse to bypass branch caps.
- No interference with the platform integrity.
- Reporting abuse: `abuse@posplatform.pk`.

### Service Level Agreement

- Uptime target: 99.5% monthly for the cloud control plane (sync, dashboard, FBR submission).
- Excluded: Pakistani internet outages affecting the client's branch; FBR/partner outages; scheduled maintenance windows announced ≥3 days ahead.
- Service credits:
  - 99.0–99.5%: 5% credit on next month's invoice.
  - 95.0–99.0%: 15% credit.
  - <95.0%: 30% credit.
- Status page (BetterStack) is the canonical record for incidents.
- Note: POS keeps operating offline-first; the SLA covers cloud functions, not branch operability — the architecture is intentionally resilient to cloud downtime.

### Data Processing Agreement

- We act as Processor for client (Controller) regarding restaurant customer data.
- We act as Controller for client's own staff PII (limited).
- Sub-processors enumerated: Hetzner, Cloudflare R2, Sentry, BetterStack, Resend, Meta WhatsApp, Expo, Doppler, FBR/PRA, JazzCash/Easypaisa/SadaPay, Foodpanda/Careem/Cheetay (the last three only if enabled by client).
- Security measures aligned with Part 13.
- Breach notification within 24 hours of becoming aware.
- Sub-processor change notification with 30 days to object.

### Other policies

- **Refund policy**: prorated refunds on annual subscriptions per the Terms; no refund for partial months.
- **Acceptable Use of Customer PII**: clients warrant they have collected customer PII lawfully and will use it only as the customer agreed.
- **Anti-fraud policy**: clients found tampering with audit logs lose service immediately and forfeit subscription credits.

## 21.4 IP & Code Ownership

- All platform source code in the monorepo: copyright held by the operating company.
- No client-funded "work for hire" goes into the shared codebase unless a separate agreement says so; client-specific extensions ship as feature flags or out-of-tree plugins.
- Open-source contributions back to libraries we depend on are encouraged; CLA not required since we contribute under the dependency's own license.
- Trademark: "PosPlatform" registered in Pakistan; logos under the same registration.

## 21.5 Legal Document Storage & Versioning

- All legal documents live in `docs/legal/` with semantic versioning and effective dates.
- Acceptance is recorded per user in `legal_acceptances` (user_id, document_key, version, accepted_at, ip).
- Material changes trigger a re-acceptance flow at next login.
- Public-facing copies served under `posplatform.pk/legal/<doc>?v=<version>`; older versions remain accessible.

```sql
CREATE TABLE legal_acceptances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  document_key TEXT NOT NULL,           -- 'terms','privacy','aup','dpa','sla'
  version TEXT NOT NULL,                -- '2026.04.01'
  accepted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ip_address INET,
  user_agent TEXT,
  UNIQUE (user_id, document_key, version)
);
```

---

# APPENDIX A — PERSPECTIVE CHECK

Per the closing instruction of the master prompt, every design decision in this guide was sanity-checked against five perspectives:

1. **A cashier under Friday-lunch pressure** — single-screen POS, 60×60 px touch targets, no router transitions, audio confirmation, sub-2-second login (Part 7).
2. **A restaurant owner checking revenue at midnight** — mobile app Home with KPIs, branch status, void approvals; PKT-aware reports (Part 9).
3. **A franchise HQ pushing a price change to 20 branches** — menu versioning + push-to-branches + WebSocket cache invalidation; offline branches receive on next sync (Parts 6, 16).
4. **A support engineer debugging a sync failure at 11pm** — sync_sessions, conflict_logs, idempotency replay, request_id correlation, structured logs with tenant/device context (Parts 5, 19).
5. **An FBR auditor examining 3 months of records** — immutable audit logs, signed exports, FBR submission state machine, retention 6 years, fiscal_invoices linkage to orders (Parts 10, 13, 21).

Any decision that survived all five perspectives is in this document. Anything ambiguous was rewritten until it survived.

---

# APPENDIX B — GLOSSARY

- **Arch A / B / C** — the three ownership architectures (single-owner / partnership / franchise).
- **Business day** — the operational "day" anchored by `business_days` rows; not a calendar day if cutover hour is non-zero.
- **HLC** — Hybrid Logical Clock; per-record timestamp ensuring deterministic conflict resolution.
- **86 (verb)** — mark an item unavailable for sale.
- **PLT-** — our internal order ID prefix (matching Pizza Planet baseline naming).
- **ULID** — universally unique lexicographically sortable identifier; replaces UUIDv4 for offline-creatable rows.
- **PKT** — Pakistan Standard Time (`Asia/Karachi`, UTC+5).
- **RLS** — PostgreSQL Row-Level Security; backbone of multi-tenancy.
- **SLA** — either the prep-time SLA on kitchen tickets or the cloud platform SLA depending on context.
- **KDS** — Kitchen Display System.
- **COD** — Cash on Delivery.
- **HQ** — brand headquarters in Architecture C.
- **NTN / STRN** — National Tax Number / Sales Tax Registration Number (Pakistan).
- **FBR / PRA / SRB / KPRA / BRA / ICT** — Pakistani federal and provincial tax authorities.

---

*End of master implementation plan. Total: 21 parts + appendices. Every decision in `My decisions.md` is reflected; every section of the master prompt is addressed. Ready for implementation.*
