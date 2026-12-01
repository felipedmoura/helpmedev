#!/usr/bin/env bash
# Publishes packages/laravel to its own read-only repository, which is what Packagist reads.
# Usage: scripts/split-laravel-package.sh <target-git-url> [tag]
#   scripts/split-laravel-package.sh git@github.com:your-org/helpmedev-laravel.git        # updates main
#   scripts/split-laravel-package.sh git@github.com:your-org/helpmedev-laravel.git v0.1.0 # also tags the split commit
# The split keeps history of packages/laravel only. Re-running is safe: it fast-forwards the target.
set -euo pipefail

target="${1:?usage: $0 <target-git-url> [tag]}"
tag="${2:-}"
branch="split/laravel-$$"

cd "$(git rev-parse --show-toplevel)"

if [ -n "$(git status --porcelain -- packages/laravel)" ]; then
  echo "packages/laravel has uncommitted changes; commit them first." >&2
  exit 1
fi

if [ -n "$tag" ] && ! [[ "$tag" =~ ^v[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.]+)?$ ]]; then
  echo "tag must look like v1.2.3 (got: $tag)" >&2
  exit 1
fi

git subtree split --prefix=packages/laravel --branch "$branch" >/dev/null
trap 'git branch -D "$branch" >/dev/null 2>&1 || true' EXIT

git push "$target" "$branch:refs/heads/main"

if [ -n "$tag" ]; then
  git push "$target" "$(git rev-parse "$branch"):refs/tags/$tag"
fi

echo "Split $(git rev-parse --short "$branch") published to $target${tag:+ as $tag}."
