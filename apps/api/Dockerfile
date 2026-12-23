# syntax=docker/dockerfile:1.7
# Build context MUST be the repository root:  docker build -f apps/api/Dockerfile -t albayan-api .
FROM node:22-alpine AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH
RUN corepack enable

FROM base AS build
WORKDIR /repo
# Copy manifests first so dependency installation is cached until a manifest changes.
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/api/package.json apps/api/
COPY packages/database/package.json packages/database/
COPY packages/validation/package.json packages/validation/
COPY packages/config-typescript/package.json packages/config-typescript/
COPY packages/config-eslint/package.json packages/config-eslint/
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --filter @albayan/api...
COPY packages/config-typescript packages/config-typescript
COPY packages/database packages/database
COPY packages/validation packages/validation
COPY apps/api apps/api
RUN pnpm --filter @albayan/api build

FROM base AS runtime
ENV NODE_ENV=production
WORKDIR /app
# Native module (argon2) and runtime-only dependencies; workspace code is already bundled into dist/main.js.
COPY --from=build /repo/apps/api/package.json ./package.json
COPY --from=build /repo/apps/api/dist ./dist
COPY --from=build /repo/packages/database/migrations ./migrations
RUN node -e "const p=require('./package.json');p.dependencies=Object.fromEntries(Object.entries(p.dependencies).filter(([k])=>!k.startsWith('@albayan/')));delete p.devDependencies;delete p.scripts;require('fs').writeFileSync('package.json',JSON.stringify(p))" \
 && pnpm install --prod --no-frozen-lockfile --ignore-workspace
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD wget -qO- http://127.0.0.1:${PORT:-4000}/health/live || exit 1
# Migrations are a separate, controlled deployment step (see docs/deployment.md) — never run implicitly on boot.
CMD ["node", "dist/main.js"]
