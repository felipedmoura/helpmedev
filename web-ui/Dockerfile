# syntax=docker/dockerfile:1

FROM node:26-alpine AS base
WORKDIR /app

# ---------------------------------------------------------------- development
# Source is bind-mounted; node_modules lives in a named volume (see compose.override.yaml).
FROM base AS development
RUN mkdir -p /app/node_modules && chown node:node /app/node_modules
COPY --chmod=755 docker/dev-entrypoint.sh /usr/local/bin/web-entrypoint
USER node
EXPOSE 5173
ENTRYPOINT ["web-entrypoint"]
CMD ["npm", "run", "dev"]

# ---------------------------------------------------------------- build
FROM base AS build
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG VITE_REPOSITORY_URL=""
ENV VITE_REPOSITORY_URL=${VITE_REPOSITORY_URL}
# Public origin (https://example.org): enables canonical links and sitemap.xml in the build.
ARG VITE_SITE_URL=""
ENV VITE_SITE_URL=${VITE_SITE_URL}
# Optional smart search (ADR 0026): the pinned model (~150 MB) is downloaded here, checked by hash and served by this
# image. Build with --build-arg SEMANTIC_SEARCH=false for a smaller image without the feature.
ARG SEMANTIC_SEARCH="true"
ENV VITE_SEMANTIC_SEARCH=${SEMANTIC_SEARCH}
RUN if [ "$SEMANTIC_SEARCH" = "true" ]; then node scripts/prepare-models.mjs; fi
RUN npm run build

# ---------------------------------------------------------------- production
# Static files + reverse proxy to the API, running as an unprivileged user.
FROM nginxinc/nginx-unprivileged:stable-alpine AS production
COPY docker/nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY docker/nginx/real-ip.conf /etc/nginx/snippets/real-ip.conf
COPY docker/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
    CMD wget -qO /dev/null http://127.0.0.1:8080/healthz || exit 1
