#!/bin/sh
# Prepares the Laravel runtime before handing over to the container command.
set -eu

if [ "${APP_ENV:-production}" = "production" ]; then
    if [ -z "${APP_KEY:-}" ]; then
        echo "APP_KEY must be set in production." >&2
        exit 1
    fi

    php artisan config:cache --no-interaction
    php artisan route:cache --no-interaction
    php artisan event:cache --no-interaction
else
    # Reinstall whenever composer.lock changed since the last install.
    lock_hash="$(sha256sum composer.lock | cut -d' ' -f1)"
    if [ "$(cat vendor/.lock-hash 2>/dev/null || true)" != "$lock_hash" ]; then
        composer install --no-interaction --prefer-dist
        echo "$lock_hash" > vendor/.lock-hash
    fi

    # The API is stateless (no sessions, cookies or encrypted payloads), so an
    # ephemeral development key is enough when none is configured.
    if [ -z "${APP_KEY:-}" ]; then
        APP_KEY="base64:$(php -r 'echo base64_encode(random_bytes(32));')"
        export APP_KEY
    fi
fi

exec "$@"
