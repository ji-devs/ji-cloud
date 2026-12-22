#!/usr/bin/env bash
# Build frontend apps once (no watch, no server) into frontend/apps/dist, with
# their web components in frontend/elements/dist. Any running dev server serves
# every app found in dist, so this is how to make embedded apps available, e.g.
# the module players that asset/play loads in an iframe.
#
#   build-apps.sh module/legacy/play module/memory/play
#   build-apps.sh --players        # every module/*/play app
#
# Re-run it to pick up code changes in these apps: they are not watched.
set -euo pipefail

repo_root="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
frontend="$repo_root/frontend"

apps=()
for arg in "$@"; do
    if [ "$arg" = "--players" ]; then
        while IFS= read -r a; do apps+=("$a"); done < <(
            grep -oE '"module/[^"]+/play"' "$frontend/available-app.mjs" | tr -d '"'
        )
    else
        apps+=("$arg")
    fi
done

if [ ${#apps[@]} -eq 0 ]; then
    echo "usage: $0 <app>... | --players" >&2
    exit 2
fi

failed=()
for app in "${apps[@]}"; do
    if ! grep -q "\"$app\"" "$frontend/available-app.mjs"; then
        echo "!! $app is not in frontend/available-app.mjs" >&2
        failed+=("$app")
        continue
    fi
    echo "== $app"
    log="$(mktemp "${TMPDIR:-/tmp}/build-apps.XXXXXX")"
    if (cd "$frontend/elements" && APP_NAME="$app" npm run --silent build:local) >"$log" 2>&1 \
        && (cd "$frontend/build-utils" && APP_NAME="$app" npm run --silent local-dev-files) >>"$log" 2>&1 \
        && (cd "$frontend/apps" && APP_NAME="$app" npx rollup --config rollup.local.mjs) >>"$log" 2>&1; then
        echo "   ok"
        rm -f "$log"
    else
        echo "!! $app failed - last lines of $log:" >&2
        tail -20 "$log" >&2
        failed+=("$app")
    fi
done

if [ ${#failed[@]} -gt 0 ]; then
    echo "failed: ${failed[*]}" >&2
    exit 1
fi
echo "built: ${apps[*]}"
