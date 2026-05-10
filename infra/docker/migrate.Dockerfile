# syntax=docker/dockerfile:1
# One-shot migration container — runs drizzle-kit migrate then exits.
FROM node:20-alpine AS deps
WORKDIR /workspace
RUN corepack enable
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml turbo.json ./
COPY packages/db/package.json packages/db/
COPY packages/ packages/
RUN pnpm install --frozen-lockfile

FROM node:20-alpine AS production
WORKDIR /workspace
RUN corepack enable
COPY --from=deps /workspace /workspace
COPY packages/db packages/db
CMD ["pnpm", "--filter=@pos/db", "migrate"]
