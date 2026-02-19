FROM node:20-alpine AS build

WORKDIR /app

# Copy monorepo root config
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./

# Copy only the packages needed for the relay server
COPY packages/protocol/ packages/protocol/
COPY packages/event-server/ packages/event-server/

# Install pnpm and dependencies
RUN corepack enable && corepack prepare pnpm@latest --activate
RUN pnpm install --frozen-lockfile --filter @anima/event-server... --filter @anima/protocol

# Build protocol first (dependency), then event-server
RUN pnpm --filter @anima/protocol build && pnpm --filter @anima/event-server build

# ── Production image ──────────────────────────────────────────
FROM node:20-alpine

WORKDIR /app

COPY --from=build /app/packages/protocol/dist/ packages/protocol/dist/
COPY --from=build /app/packages/protocol/package.json packages/protocol/package.json
COPY --from=build /app/packages/event-server/dist/ packages/event-server/dist/
COPY --from=build /app/packages/event-server/package.json packages/event-server/package.json
COPY --from=build /app/packages/event-server/node_modules/ packages/event-server/node_modules/
COPY --from=build /app/node_modules/ node_modules/
COPY --from=build /app/package.json package.json

ENV NODE_ENV=production
ENV PORT=8080

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:${PORT}/health || exit 1

CMD ["node", "packages/event-server/dist/relay-standalone.js"]
