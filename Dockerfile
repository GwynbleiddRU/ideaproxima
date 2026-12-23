# syntax=docker/dockerfile:1
# The ideaproxima image: the API process serving the built web app and /v1 on one port. Build from the repository
# root:
#   docker build -t ideaproxima .
# For release packaging, migration, worker and API rollout see deploy/README.md.
# Locally, docker-compose.yml runs all of this for you: `docker compose up --build`.
#
# Install scripts are skipped (--ignore-scripts): the only packages that have one ship their binaries through
# optional dependencies anyway (the same decision as `allowScripts` in the root package.json).

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/domain/package.json packages/domain/
COPY packages/contracts/package.json packages/contracts/
COPY packages/i18n/package.json packages/i18n/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN --mount=type=cache,target=/root/.npm npm ci --ignore-scripts
COPY tsconfig.base.json ./
COPY packages packages
COPY apps/api apps/api
COPY apps/web apps/web
COPY docs/user docs/user
ARG APP_COMMIT=unknown
# Web app (static files) first, then the API bundle and operator commands.
RUN VITE_APP_COMMIT="$APP_COMMIT" npm run build

FROM node:22-alpine AS runtime
ARG APP_COMMIT=unknown
ENV NODE_ENV=production
ENV APP_COMMIT=$APP_COMMIT
LABEL org.opencontainers.image.revision=$APP_COMMIT
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/domain/package.json packages/domain/
COPY packages/contracts/package.json packages/contracts/
COPY packages/i18n/package.json packages/i18n/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
# Production dependencies of the API only: the web app is bundled, so its packages are all dev dependencies.
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev --ignore-scripts \
    && apk upgrade --no-cache \
    && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
    && rm -f /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
    && rm -f /usr/local/bin/yarn /usr/local/bin/yarnpkg \
    && rm -rf /opt/yarn-*
COPY --from=build /app/apps/api/dist apps/api/dist
COPY --from=build /app/apps/web/dist apps/web/dist
COPY apps/api/drizzle apps/api/drizzle
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT:-3000}/readyz" >/dev/null || exit 1
CMD ["node", "apps/api/dist/main.js"]
