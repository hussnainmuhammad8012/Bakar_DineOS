# syntax=docker/dockerfile:1
FROM node:20-alpine AS deps
WORKDIR /workspace
RUN corepack enable
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml turbo.json ./
COPY apps/superadmin-web/package.json apps/superadmin-web/
COPY packages/ packages/
RUN pnpm install --frozen-lockfile

FROM node:20-alpine AS build
WORKDIR /workspace
RUN corepack enable
COPY --from=deps /workspace /workspace
COPY . .
RUN pnpm turbo run build --filter=superadmin-web

FROM node:20-alpine AS production
WORKDIR /app
COPY --from=build /workspace/apps/superadmin-web/.next/standalone ./
COPY --from=build /workspace/apps/superadmin-web/.next/static ./apps/superadmin-web/.next/static
COPY --from=build /workspace/apps/superadmin-web/public ./apps/superadmin-web/public
ENV NODE_ENV=production PORT=3000
EXPOSE 3000
CMD ["node", "apps/superadmin-web/server.js"]

FROM node:20-alpine AS dev
WORKDIR /workspace
RUN corepack enable
COPY --from=deps /workspace/node_modules /workspace/node_modules
COPY . .
EXPOSE 3001
CMD ["pnpm", "--filter=superadmin-web", "dev"]
