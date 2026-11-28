#!/bin/sh
# Prints fresh production secrets in .env format.
# Usage: ./scripts/generate-secrets.sh >> .env
set -eu

random_base64() {
    head -c "$1" /dev/urandom | base64 | tr -d '\n'
}

random_token() {
    head -c 64 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | cut -c1-48
}

echo "APP_KEY=base64:$(random_base64 32)"
echo "REDIS_PASSWORD=$(random_token)"
echo "NETKIT_TOKEN=$(random_token)"
echo "DB_PASSWORD=$(random_token)"
