#!/usr/bin/env bash
# Serve frontend/elements/dist (the web components, custom-elements.js) on
# port 4103 with CORS. Every app's dev index.html loads
# http://localhost:4103/<app>/custom-elements.js, but only the media server
# (local-main / local-iframe-with-media) serves that port. Run this alongside
# the *-no-media tasks. The elements watcher rebuilds dist, and this serves
# the new files as they appear. Never exits: run it in the background.
set -euo pipefail

repo_root="$(cd "$(dirname "$0")/../../../.." && pwd)"
port=4103 # hardcoded in frontend/build-utils/dev-index.html

if lsof -nP -iTCP:$port -sTCP:LISTEN >/dev/null 2>&1; then
  echo "port $port already in use:"
  lsof -nP -iTCP:$port -sTCP:LISTEN
  exit 1
fi

# Run from build-utils so express/cors resolve from its node_modules.
cd "$repo_root/frontend/build-utils"
exec node --input-type=module -e "
import express from 'express';
import cors from 'cors';
import path from 'path';
const dir = path.resolve('../elements/dist');
const app = express();
app.use(cors());
app.use(express.static(dir, { cacheControl: false }));
app.listen($port, () => console.log('Elements served on port $port from ' + dir));
"
