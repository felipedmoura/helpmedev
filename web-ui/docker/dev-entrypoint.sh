#!/bin/sh
# Installs dependencies when package-lock.json changed since the last install.
set -eu

lock_hash="$(sha256sum package-lock.json | cut -d' ' -f1)"

if [ "$(cat node_modules/.lock-hash 2>/dev/null || true)" != "$lock_hash" ]; then
    npm ci --no-audit --no-fund
    echo "$lock_hash" > node_modules/.lock-hash
fi

exec "$@"
