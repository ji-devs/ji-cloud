#!/usr/bin/env bash
# One-time (idempotent) setup for local frontend dev.
# Checks tools and .env, and installs missing npm deps. Safe to re-run.
# Never prints secret values.

set -uo pipefail

REPO_ROOT="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
ENV_FILE="$REPO_ROOT/.env"
FRONTEND="$REPO_ROOT/frontend"
problems=0

ok()   { echo "  ok    $*"; }
warn() { echo "  WARN  $*"; }
fail() { echo "  FAIL  $*"; problems=$((problems + 1)); }

env_val() { grep -E "^$1=" "$ENV_FILE" 2>/dev/null | tail -1 | cut -d= -f2- | tr -d '"'; }

echo "== tools"
for t in cargo node npm cargo-make; do
    if command -v "$t" >/dev/null 2>&1; then ok "$t"; else fail "$t missing"; fi
done
command -v cargo-make >/dev/null 2>&1 || echo "        install with: cargo install cargo-make"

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
if [ ! -f "$ENV_FILE" ]; then
    fail ".env missing - get the team .env from a teammate (or start from .env.sample)"
else
    ok ".env exists"
    api="$(env_val LOCAL_API_URL)"
    if [ -n "$api" ]; then ok "LOCAL_API_URL=$api"; else warn "LOCAL_API_URL unset - frontend will call http://localhost:8080 (needs local backend)"; fi

    if [ -n "$(env_val FONTAWESOME_NPM_AUTH_TOKEN)" ]; then ok "FONTAWESOME_NPM_AUTH_TOKEN set"; else fail "FONTAWESOME_NPM_AUTH_TOKEN missing - needed to npm install frontend/elements"; fi

    if [ -n "$(env_val LOCAL_API_AUTH_OVERRIDE)" ]; then
        warn "LOCAL_API_AUTH_OVERRIDE is active - every API call runs as whoever owns that token. Make sure it is YOUR token, or comment it out and log in normally."
    fi

    media="$(env_val LOCAL_CDN_MEDIA_DIR)"
    if [ -n "$media" ] && [ ! -d "$media" ]; then
        warn "LOCAL_CDN_MEDIA_DIR=$media does not exist on this machine (probably a teammate's path). Set it to your local copy of the media folder or \"\", and use the *-no-media tasks."
    fi

    for v in LOCAL_UPLOADS_URL LOCAL_MEDIA_URL LOCAL_LEGACY_URL; do
        val="$(env_val "$v")"
        if [ -n "$val" ]; then ok "$v=$val"; else warn "$v unset - set it as in .env.sample (sandbox/CDN URL), or that content tries localhost and fails"; fi
    done

    iframe="$(env_val LOCAL_PAGES_URL_IFRAME)"
    if [ "$iframe" = "http://localhost:4105" ]; then
        ok "LOCAL_PAGES_URL_IFRAME=$iframe"
    else
        fail "LOCAL_PAGES_URL_IFRAME=${iframe:-<unset>} - set it to \"http://localhost:4105\" so JIG players and module iframes load from the local-iframe dev server (the sandbox pages site asks for a password)"
    fi

    for v in LOCAL_PAGES_URL LOCAL_FRONTEND_URL; do
        [ -n "$(env_val "$v")" ] && warn "$v is set - links between apps will leave localhost. Usually leave this commented out."
    done
fi

echo "== npm deps"
for d in apps build-utils elements; do
    if [ -d "$FRONTEND/$d/node_modules" ]; then
        ok "frontend/$d"
        continue
    fi
    echo "  ...   installing frontend/$d"
    if [ "$d" = elements ]; then
        # elements/.npmrc reads the Font Awesome Pro token from the environment
        FONTAWESOME_NPM_AUTH_TOKEN="$(env_val FONTAWESOME_NPM_AUTH_TOKEN)"
        export FONTAWESOME_NPM_AUTH_TOKEN
    fi
    if (cd "$FRONTEND/$d" && npm install >/dev/null 2>&1); then
        ok "frontend/$d installed"
    else
        fail "npm install failed in frontend/$d - rerun it there to see the error"
    fi
done

echo
if [ "$problems" -eq 0 ]; then echo "Setup OK."; else echo "$problems problem(s) - fix the FAIL lines above."; exit 1; fi
