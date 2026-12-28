#!/bin/bash
# The setup script of the Claude Code cloud environment. Paste it into the
# environment's "Setup script" box at claude.ai/code; a change here has no
# effect until it is pasted again. See documentation/docs/getting-started/cloud.md.
#
# It installs the tools the VM lacks, as root on Ubuntu 24.04 (x86_64). The
# result is cached only if it finishes within about five minutes, so the slow
# parts run side by side with a time limit. The environment variables are not
# set yet, and the repo may not be there: what needs either is in
# .claude/hooks/cloud-session-start.sh.
set -uo pipefail
export PATH="$HOME/.cargo/bin:$HOME/.local/bin:$PATH"

TASK_VERSION=3.53.1       # as in .github/workflows
SQLX_VERSION=0.9.0        # as in backend/api/Cargo.lock
ACTIONLINT_VERSION=1.7.12
NODE_VERSION=24.18.0      # only used if the VM's own Node 24 is too old

# frontend/package.json wants Node 24.15 or later; the VM's default is 22.
setup_node() {
  local dir=/opt/node24
  if ! "$dir/bin/node" -e 'process.exit(+process.versions.node.split(".")[1] >= 15 ? 0 : 1)' 2>/dev/null; then
    dir=/opt/node-v$NODE_VERSION
    mkdir -p "$dir"
    curl -fsSL "https://nodejs.org/dist/v$NODE_VERSION/node-v$NODE_VERSION-linux-x64.tar.gz" |
      tar -xz --strip-components=1 -C "$dir" || return 1
  fi
  mkdir -p /opt/jigzi
  ln -sfn "$dir" /opt/jigzi/node
}

setup_task() {
  UV_TOOL_BIN_DIR=/usr/local/bin uv tool install --quiet "go-task-bin==$TASK_VERSION"
}

# rust-toolchain.toml asks for nightly.
setup_rust() {
  if ! command -v rustup >/dev/null; then
    curl -fsSL -o /tmp/rustup-init https://static.rust-lang.org/rustup/dist/x86_64-unknown-linux-gnu/rustup-init || return 1
    chmod +x /tmp/rustup-init
    /tmp/rustup-init -y --no-modify-path --profile minimal --default-toolchain none || return 1
  fi
  rustup toolchain install nightly --profile minimal --component rustfmt,clippy || return 1
  # Only for changes to SQL queries, so not worth losing the cache over.
  timeout 200 cargo +nightly install --quiet --locked "sqlx-cli@$SQLX_VERSION" --no-default-features --features postgres,rustls ||
    echo "sqlx-cli was not installed"
}

setup_actionlint() {
  GOBIN=/usr/local/bin timeout 200 go install "github.com/rhysd/actionlint/cmd/actionlint@v$ACTIONLINT_VERSION"
}

# The Chrome DevTools MCP (.mcp.json) looks for Chrome here, and Chrome only
# starts as root without its sandbox.
setup_chrome() {
  local chrome=/opt/google/chrome/chrome real=/usr/bin/google-chrome
  mkdir -p /opt/google/chrome
  if [ -e "$chrome" ]; then
    grep -qa '^exec .*--no-sandbox' "$chrome" && return 0
    real=$chrome.real
    mv "$chrome" "$real"
  fi
  printf '#!/bin/sh\nexec %s --no-sandbox "$@"\n' "$real" > "$chrome"
  chmod +x "$chrome"
}

for part in node task rust actionlint chrome; do
  ( "setup_$part" && echo "ok: $part" || echo "FAILED: $part" ) &
done
wait
# A failed part must not keep the session from starting: the hook reports it.
exit 0
