# syntax=docker/dockerfile:1
FROM node:20-alpine AS deps
WORKDIR /workspace
RUN corepack enable
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml turbo.json ./
COPY apps/web-dashboard/package.json apps/web-dashboard/
COPY packages/ packages/
RUN pnpm install --frozen-lockfile

FROM node:20-alpine AS build
WORKDIR /workspace
RUN corepack enable
COPY --from=deps /workspace /workspace
COPY . .
RUN pnpm turbo run build --filter=web-dashboard

FROM node:20-alpine AS production
WORKDIR /app
COPY --from=build /workspace/apps/web-dashboard/.next/standalone ./
COPY --from=build /workspace/apps/web-dashboard/.next/static ./apps/web-dashboard/.next/static
COPY --from=build /workspace/apps/web-dashboard/public ./apps/web-dashboard/public
ENV NODE_ENV=production PORT=3000
EXPOSE 3000
CMD ["node", "apps/web-dashboard/server.js"]

FROM node:20-alpine AS dev
WORKDIR /workspace
RUN corepack enable
COPY --from=deps /workspace/node_modules /workspace/node_modules
COPY . .
EXPOSE 3000
CMD ["pnpm", "--filter=web-dashboard", "dev"]
