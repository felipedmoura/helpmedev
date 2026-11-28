#!/bin/sh
# Starts Redis as a non-persistent cache/queue. A password is enforced when
# REDIS_PASSWORD is set (always in production, see compose.prod.yaml).
set -eu

set -- redis-server \
    --save "" \
    --appendonly no \
    --maxmemory 256mb \
    --maxmemory-policy volatile-lru

if [ -n "${REDIS_PASSWORD:-}" ]; then
    set -- "$@" --requirepass "$REDIS_PASSWORD"
fi

exec docker-entrypoint.sh "$@"
