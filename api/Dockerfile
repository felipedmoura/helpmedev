# syntax=docker/dockerfile:1

# ---------------------------------------------------------------- base
# FrankenPHP (Caddy + PHP) serves the API without a separate FPM/nginx pair.
FROM dunglas/frankenphp:1-php8.5-alpine AS base

ARG UID=1000
ARG GID=1000

# The binary ships with cap_net_bind_service; we listen on 8000, so drop it to
# run under `cap_drop: ALL` + `no-new-privileges`.
RUN install-php-extensions intl opcache pcntl pdo_pgsql redis \
    && apk add --no-cache --virtual .setcap libcap \
    && setcap -r /usr/local/bin/frankenphp \
    && apk del .setcap \
    && addgroup -g "${GID}" app \
    && adduser -D -u "${UID}" -G app app \
    && mkdir -p /data/caddy /config/caddy \
    && chown -R app:app /data /config /app

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
COPY docker/frankenphp/Caddyfile /etc/frankenphp/Caddyfile
COPY --chmod=755 docker/entrypoint.sh /usr/local/bin/api-entrypoint

ENV COMPOSER_HOME=/tmp/composer \
    PORT=8000

WORKDIR /app
EXPOSE 8000

ENTRYPOINT ["api-entrypoint"]
CMD ["frankenphp", "run", "--config", "/etc/frankenphp/Caddyfile"]

# ---------------------------------------------------------------- development
# Source is bind-mounted; dependencies are installed by the entrypoint.
FROM base AS development

RUN cp "$PHP_INI_DIR/php.ini-development" "$PHP_INI_DIR/php.ini"

USER app

HEALTHCHECK --interval=10s --timeout=3s --start-period=60s --retries=5 \
    CMD wget -qO /dev/null "http://127.0.0.1:${PORT}/up" || exit 1

# ---------------------------------------------------------------- production
FROM base AS production

RUN cp "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini"
COPY docker/php/production.ini "$PHP_INI_DIR/conf.d/zz-production.ini"

USER app

COPY --chown=app:app composer.json composer.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --prefer-dist --no-interaction

COPY --chown=app:app . .
RUN composer dump-autoload --optimize --classmap-authoritative --no-dev \
    && rm -rf tests "${COMPOSER_HOME}"

ENV APP_ENV=production \
    APP_DEBUG=false

HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=3 \
    CMD wget -qO /dev/null "http://127.0.0.1:${PORT}/up" || exit 1
