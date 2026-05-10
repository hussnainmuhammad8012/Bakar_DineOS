# syntax=docker/dockerfile:1
FROM node:20-alpine AS deps
WORKDIR /workspace
RUN corepack enable
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml turbo.json ./
COPY apps/worker/package.json apps/worker/
COPY packages/ packages/
RUN pnpm install --frozen-lockfile

FROM node:20-alpine AS build
WORKDIR /workspace
RUN corepack enable
COPY --from=deps /workspace /workspace
COPY . .
RUN pnpm turbo run build --filter=worker
RUN pnpm deploy --filter=worker --prod /out

FROM gcr.io/distroless/nodejs20-debian12 AS production
WORKDIR /app
COPY --from=build /out /app
ENV NODE_ENV=production
USER nonroot:nonroot
CMD ["dist/index.js"]

FROM node:20-alpine AS dev
WORKDIR /workspace
RUN corepack enable
COPY --from=deps /workspace/node_modules /workspace/node_modules
COPY . .
CMD ["pnpm", "--filter=worker", "dev"]
