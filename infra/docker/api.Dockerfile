# syntax=docker/dockerfile:1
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
RUN pnpm turbo run build --filter=api
RUN pnpm deploy --filter=api --prod /out

FROM gcr.io/distroless/nodejs20-debian12 AS production
WORKDIR /app
COPY --from=build /out /app
ENV NODE_ENV=production
EXPOSE 4000
USER nonroot:nonroot
CMD ["dist/server.js"]

# dev target used by docker-compose
FROM node:20-alpine AS dev
WORKDIR /workspace
RUN corepack enable
COPY --from=deps /workspace/node_modules /workspace/node_modules
COPY . .
EXPOSE 4000
CMD ["pnpm", "--filter=api", "dev"]
