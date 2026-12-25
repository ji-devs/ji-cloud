#!/usr/bin/env bash
# One-time (idempotent) setup for local frontend dev.
# Checks tools and .env, and installs missing npm deps. Safe to re-run.
# Never prints secret values.

set -uo pipefail

REPO_ROOT="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
ENV_FILE="$REPO_ROOT/.env"
problems=0

ok()   { echo "  ok    $*"; }
warn() { echo "  WARN  $*"; }
fail() { echo "  FAIL  $*"; problems=$((problems + 1)); }

# In a Claude Code cloud session the values are environment variables, without a file.
cloud=false
[ "${CLAUDE_CODE_REMOTE:-}" = true ] && [ ! -f "$ENV_FILE" ] && cloud=true

env_val() {
    if $cloud; then printenv "$1"; return; fi
    grep -E "^$1=" "$ENV_FILE" 2>/dev/null | tail -1 | cut -d= -f2- | tr -d "\"'"
}

echo "== tools"
for t in node npm task; do
    if command -v "$t" >/dev/null 2>&1; then ok "$t"; else fail "$t missing"; fi
done
command -v task >/dev/null 2>&1 || echo "        install Task: https://taskfile.dev/installation/"

# WSL only: the Chrome DevTools MCP runs inside WSL and can't use Windows' Chrome.
# A warning, not a failure: the dev servers work without it.
case "$(uname -r)" in
    *[Mm]icrosoft*)
        echo "== browser (WSL)"
        if [ -x /opt/google/chrome/chrome ]; then
            ok "Chrome installed in WSL"
        else
            warn "Chrome isn't installed in WSL - the Chrome DevTools MCP needs it (Chrome on Windows doesn't count). See \"Automated tests in Chrome\" in the frontend-dev skill."
        fi
        ;;
esac

echo "== .env ($ENV_FILE)"
if ! $cloud && [ ! -f "$ENV_FILE" ]; then
    fail ".env missing - get the team .env from a teammate (or start from .env.sample)"
else
    if $cloud; then ok "using the cloud environment's variables"; else ok ".env exists"; fi
    api="$(env_val LOCAL_API_URL)"
    if [ -n "$api" ]; then ok "LOCAL_API_URL=$api"; else warn "LOCAL_API_URL unset - frontend will call http://localhost:8080 (needs local backend)"; fi

    if [ -n "$(env_val LOCAL_API_AUTH_OVERRIDE)" ]; then
        warn "LOCAL_API_AUTH_OVERRIDE is active - every API call runs as whoever owns that token. Make sure it is YOUR token, or comment it out and log in normally."
    fi

    media="$(env_val LOCAL_CDN_MEDIA_DIR)"
    if [ -n "$media" ] && [ ! -d "$media" ]; then
        warn "LOCAL_CDN_MEDIA_DIR=$media does not exist on this machine (probably a teammate's path). Set it to your local copy of the media folder or \"\", and run the dev server without MEDIA=true."
    fi

    for v in LOCAL_UPLOADS_URL LOCAL_MEDIA_URL LOCAL_LEGACY_URL; do
        val="$(env_val "$v")"
        if [ -n "$val" ]; then ok "$v=$val"; else warn "$v unset - set it as in .env.sample (sandbox/CDN URL), or that content tries localhost and fails"; fi
    done

    iframe="$(env_val LOCAL_PAGES_URL_IFRAME)"
    if [ "$iframe" = "http://localhost:4105" ]; then
        ok "LOCAL_PAGES_URL_IFRAME=$iframe"
    else
        fail "LOCAL_PAGES_URL_IFRAME=${iframe:-<unset>} - set it to \"http://localhost:4105\" so JIG players and module iframes load from the frontend:dev:iframe dev server (the sandbox pages site asks for a password)"
    fi

    for v in LOCAL_PAGES_URL LOCAL_FRONTEND_URL; do
        [ -n "$(env_val "$v")" ] && warn "$v is set - links between apps will leave localhost. Usually leave this commented out."
    done
fi

echo "== npm deps"
if [ -d "$REPO_ROOT/frontend/node_modules" ]; then
    ok "frontend"
elif command -v task >/dev/null 2>&1; then
    echo "  ...   installing frontend"
    if (cd "$REPO_ROOT" && task frontend:install >/dev/null 2>&1); then
        ok "frontend installed"
    else
        fail "npm ci failed in frontend - run \"task frontend:install\" to see the error"
    fi
fi

echo
if [ "$problems" -eq 0 ]; then echo "Setup OK."; else echo "$problems problem(s) - fix the FAIL lines above."; exit 1; fi
