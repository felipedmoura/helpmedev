#!/usr/bin/env bash
# Zero-downtime blue-green deploys of the production stack (ADR 0023, docs/guides/blue-green-deployment.md).
#
# Usage: scripts/deploy.sh [deploy|rollback|status]
#   deploy    Build the idle color, start it next to the live one, smoke test it, switch the router
#             (graceful nginx reload), drain, then stop the old color. The default command.
#   rollback  Switch back to the previous color using its existing images (no build).
#   status    Show the live color and the containers of each project.
#
# Environment (or .env): TUNNEL_TOKEN (enables the Cloudflare Tunnel), DEPLOY_PROJECT (default helpmedev),
# DEPLOY_DRAIN_SECONDS (default 15), DEPLOY_WAIT_TIMEOUT (default 300).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

STATE_DIR="$ROOT/.deploy"
STATE_FILE="$STATE_DIR/color.conf"
ROUTER_IMAGE="nginxinc/nginx-unprivileged:stable-alpine"
APP_SERVICES=(netkit api worker web-ui)
LEGACY_SERVICES=(web-ui api worker scheduler netkit migrate)

# Last assignment in .env wins, as for Compose (generate-secrets.sh appends to it).
env_value() {
    local name=$1
    if [[ -n "${!name:-}" ]]; then
        printf '%s' "${!name}"
    elif [[ -f .env ]]; then
        grep -E "^${name}=" .env | tail -n 1 | cut -d= -f2- | sed -e 's/^["'\'']//' -e 's/["'\'']$//' || true
    fi
}

export DEPLOY_PROJECT="${DEPLOY_PROJECT:-$(env_value DEPLOY_PROJECT)}"
DEPLOY_PROJECT="${DEPLOY_PROJECT:-helpmedev}"
DRAIN_SECONDS="${DEPLOY_DRAIN_SECONDS:-$(env_value DEPLOY_DRAIN_SECONDS)}"
DRAIN_SECONDS="${DRAIN_SECONDS:-15}"
WAIT_TIMEOUT="${DEPLOY_WAIT_TIMEOUT:-$(env_value DEPLOY_WAIT_TIMEOUT)}"
WAIT_TIMEOUT="${WAIT_TIMEOUT:-300}"

BASE_FILES=(-f compose.yaml -f compose.prod.yaml)
SHARED_FILES=("${BASE_FILES[@]}")
SHARED_SERVICES=(router)
if [[ -n "$(env_value TUNNEL_TOKEN)" ]]; then
    SHARED_FILES+=(-f compose.tunnel.yaml -f deploy/blue-green/compose.shared.yaml -f deploy/blue-green/compose.shared.tunnel.yaml)
    SHARED_SERVICES+=(cloudflared)
else
    SHARED_FILES+=(-f deploy/blue-green/compose.shared.yaml)
fi

log() { printf '\033[1;34m==>\033[0m %s\n' "$*"; }
die() { printf '\033[1;31merror:\033[0m %s\n' "$*" >&2; exit 1; }

shared() { docker compose -p "$DEPLOY_PROJECT" "${SHARED_FILES[@]}" "$@"; }
color() {
    local c=$1
    shift
    DEPLOY_COLOR="$c" docker compose -p "$DEPLOY_PROJECT-$c" "${BASE_FILES[@]}" -f deploy/blue-green/compose.color.yaml "$@"
}

other() { [[ $1 == blue ]] && echo green || echo blue; }

active_color() {
    # shellcheck disable=SC2016 # $active_color is an nginx variable
    [[ -f $STATE_FILE ]] && sed -n -E 's/^set \$active_color (blue|green);$/\1/p' "$STATE_FILE"
    return 0
}

router_running() { [[ -n "$(shared ps -q --status running router 2>/dev/null)" ]]; }

# GET through a throwaway container on the internal apps network (works before the router exists).
probe() {
    docker run --rm --network "${DEPLOY_PROJECT}_apps" --entrypoint wget "$ROUTER_IMAGE" -q -T 10 -O /dev/null "$1"
}

smoke_test() {
    local c=$1 base="http://web-ui-$1:8080"
    log "Smoke testing $c"
    probe "$base/healthz" && probe "$base/" && probe "$base/api/v1" && probe "$base/api/v1/health"
}

write_state() {
    umask 022
    mkdir -p "$STATE_DIR"
    # shellcheck disable=SC2016 # $active_color is an nginx variable
    printf 'set $active_color %s;\n' "$1" > "$STATE_FILE.tmp"
    mv "$STATE_FILE.tmp" "$STATE_FILE"
}

switch_to() {
    local c=$1 previous
    previous="$(active_color)"
    write_state "$c"
    if router_running; then
        log "Switching the router to $c (graceful reload)"
        if ! shared exec -T router sh -c 'nginx -t -q && nginx -s reload'; then
            [[ -n $previous ]] && write_state "$previous"
            die "router reload failed; still serving ${previous:-nothing}"
        fi
    fi
    log "Starting the router${SHARED_SERVICES[1]:+ and cloudflared}"
    shared up -d --wait --wait-timeout "$WAIT_TIMEOUT" "${SHARED_SERVICES[@]}"
}

remove_legacy() {
    # Application containers of the single-stack layout (compose.prod.yaml alone) under the shared project.
    if [[ -n "$(shared ps -a -q "${LEGACY_SERVICES[@]}" 2>/dev/null)" ]]; then
        log "Removing the single-stack application containers"
        shared rm -s -f "${LEGACY_SERVICES[@]}"
    fi
}

lock() {
    mkdir -p "$STATE_DIR"
    if command -v flock >/dev/null; then
        exec 9>"$STATE_DIR/lock"
        flock -n 9 || die "another deploy is running"
    fi
}

activate() {
    local target=$1 build=$2 live
    live="$(active_color)"
    [[ $target == "$live" ]] && die "$target is already live"

    log "Live: ${live:-none}; deploying: $target"
    log "Starting PostgreSQL and Redis"
    shared up -d --wait --wait-timeout "$WAIT_TIMEOUT" postgres redis
    if ! docker network inspect "${DEPLOY_PROJECT}_apps" >/dev/null 2>&1; then
        # Creates the router's networks without starting it: it must not take traffic before a color is up.
        shared up --no-start router
    fi

    if [[ $build == yes ]]; then
        log "Building $target"
        color "$target" build
    fi

    log "Starting $target (migrations run first)"
    if ! color "$target" up -d --no-build --wait --wait-timeout "$WAIT_TIMEOUT" "${APP_SERVICES[@]}" || ! smoke_test "$target"; then
        color "$target" logs --no-color --tail 40 migrate api web-ui >&2 || true
        color "$target" stop >/dev/null 2>&1 || true
        die "$target failed to start; ${live:-nothing} is still live"
    fi

    switch_to "$target"
    shared exec -T router wget -q -T 10 -O /dev/null http://127.0.0.1:8080/api/v1/health \
        || die "the router cannot reach $target; roll back with: scripts/deploy.sh rollback"
    remove_legacy

    if [[ -n $live ]]; then
        log "Draining $live for ${DRAIN_SECONDS}s"
        sleep "$DRAIN_SECONDS"
        color "$live" stop scheduler
    fi
    # One scheduler at a time: the new one starts once the old one is gone.
    color "$target" up -d --no-build --no-deps --wait --wait-timeout "$WAIT_TIMEOUT" scheduler
    if [[ -n $live ]]; then
        log "Stopping $live (kept for rollback)"
        color "$live" stop
    fi
    log "Done: $target is live"
}

cmd_status() {
    echo "Live color: $(active_color || true)"
    for c in blue green; do
        echo
        echo "[$DEPLOY_PROJECT-$c]"
        color "$c" ps -a --format 'table {{.Service}}\t{{.Status}}\t{{.Image}}'
    done
    echo
    echo "[$DEPLOY_PROJECT]"
    shared ps -a --format 'table {{.Service}}\t{{.Status}}'
}

main() {
    local cmd=${1:-deploy} live
    case $cmd in
        deploy)
            lock
            live="$(active_color)"
            activate "$(other "${live:-green}")" yes
            ;;
        rollback)
            lock
            live="$(active_color)"
            [[ -n $live ]] || die "nothing is deployed yet"
            [[ -n "$(color "$(other "$live")" ps -a -q api)" ]] || die "no previous color to roll back to"
            activate "$(other "$live")" no
            ;;
        status) cmd_status ;;
        *) die "unknown command '$cmd' (deploy, rollback, status)" ;;
    esac
}

main "$@"
