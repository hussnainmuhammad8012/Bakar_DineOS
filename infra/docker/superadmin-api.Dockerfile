# syntax=docker/dockerfile:1
FROM node:20-alpine AS deps
WORKDIR /workspace
RUN corepack enable
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml turbo.json ./
COPY apps/superadmin-api/package.json apps/superadmin-api/
COPY packages/ packages/
RUN pnpm install --frozen-lockfile

FROM node:20-alpine AS build
WORKDIR /workspace
RUN corepack enable
COPY --from=deps /workspace /workspace
COPY . .
RUN pnpm turbo run build --filter=superadmin-api
RUN pnpm deploy --filter=superadmin-api --prod /out

FROM gcr.io/distroless/nodejs20-debian12 AS production
WORKDIR /app
COPY --from=build /out /app
ENV NODE_ENV=production
EXPOSE 4001
USER nonroot:nonroot
CMD ["dist/server.js"]

FROM node:20-alpine AS dev
WORKDIR /workspace
RUN corepack enable
COPY --from=deps /workspace/node_modules /workspace/node_modules
COPY . .
EXPOSE 4001
CMD ["pnpm", "--filter=superadmin-api", "dev"]
