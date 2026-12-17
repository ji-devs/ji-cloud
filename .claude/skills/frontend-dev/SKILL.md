---
name: frontend-dev
description: Set up and run the ji-cloud frontend locally with live rebuild/reload (cargo make local-* in frontend/apps), pointed at the sandbox API. Use when asked to start, stop or restart the frontend dev server, run a specific app or module (home, user, asset/edit, module/*/edit|play, ...), do first-time frontend setup, or fix the local .env.
---

# Frontend dev servers

Each frontend app is its own SPA (Rust → WASM via rollup). You run **one dev
server per app** you are working on; it watches the code and rebuilds, and the
browser live-reloads. For frontend-only work the API is the deployed
**sandbox** API, so no backend is needed.

## 1. Setup (first time, or if anything looks off)

Run the setup check from the repo root. It is idempotent: it checks tools and
`.env`, warns about values that belong to someone else, and installs any
missing npm deps (including `frontend/elements`, which needs the Font Awesome
Pro token from `.env`).

```
bash .claude/skills/frontend-dev/scripts/setup.sh
```

Fix any `FAIL` lines before continuing. Notes on what it checks:

- **`.env`** (repo root, gitignored). Get the team `.env` from a teammate; don't
  build one from `.env.sample` unless you have to, since it lacks secrets like
  `FONTAWESOME_NPM_AUTH_TOKEN`. Never print or commit secret values.
- **Personal values to change after copying a teammate's `.env`:**
  - `LOCAL_API_AUTH_OVERRIDE`: a saved sandbox login token. If it is
    someone else's, every API call runs as them. Comment it out (then log
    in normally) or replace it with your own token from your browser cookie.
  - `LOCAL_CDN_MEDIA_DIR`: path to a local `ji-cloud-media` checkout. Set
    it to `""` if you don't have one, and use the `*-no-media` tasks.
- **Must be set for frontend-only work:** `LOCAL_API_URL`,
  `LOCAL_UPLOADS_URL`, `LOCAL_MEDIA_URL` (sandbox / `media.jigzi.org`).
- **Leave unset:** `LOCAL_PAGES_URL`, `LOCAL_PAGES_URL_IFRAME`,
  `LOCAL_FRONTEND_URL`. If they're set, links between apps go to sandbox
  instead of staying on localhost.
- Tools: `cargo-make` (`cargo install cargo-make`), node/npm. The Rust nightly
  toolchain comes from `rust-toolchain.toml`.

## 2. Start an app

From `frontend/apps`, run the server **in the background** (it never exits):

```
cd frontend/apps && cargo make local-main-no-media <app>
```

`<app>` is one of the names in `frontend/available-app.mjs`, e.g. `home` (the
main landing site), `user`, `asset/edit`, `asset/play`,
`module/memory/edit`, `module/memory/play`, `dev/scratch/001`.

| Task | Port | Media server | Use for |
|---|---|---|---|
| `local-main-no-media` | 4104 | no | **default**, with media from `media.jigzi.org` |
| `local-main` | 4104 | yes (4102) | only with a local `ji-cloud-media` checkout |
| `local-iframe` | 4105 | no | a second app that is embedded in an iframe, e.g. `module/*/play` inside `module/*/edit` |
| `local-iframe-with-media` | 4105 | yes | same, with local media |

(The docs in `documentation/.../commands.md` say `local-main-nomedia`; the
real task name is `local-main-no-media`.)

What it does: builds `frontend/elements` once, writes `apps/dist/<app>/index.html`,
then watches **both** the elements (web components) and the Rust app. It
rebuilds on changes to `crates/entry/<app>`, the shared `components`, `utils`
and `renderer` crates, `elements`, and `shared/rust`.

**Ready check:** the first build takes ~30–60s (longer on a cold cargo cache).
It's ready when the log shows `waiting for changes...` and this returns 200:

```
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:4104/<app>/
```

Then open **http://localhost:4104/<app>/** (e.g. http://localhost:4104/home/).
Note the app name is in the path; `/` alone does not serve the app.

Only one `local-main*` app at a time, since they share port 4104. To work
on a module editor and its player together, run the editor with
`local-main-no-media` and the player with `local-iframe` in parallel.

## 3. Stop

Stop the background task you started (by its task id). Then confirm nothing
is left listening:

```
lsof -nP -iTCP:4104 -sTCP:LISTEN; lsof -nP -iTCP:4105 -sTCP:LISTEN
```

Only stop servers you started. If a port is taken by something else, tell the
user rather than killing it.

## Troubleshooting

- **`npm install` in `frontend/elements` fails with E401**:
  `FONTAWESOME_NPM_AUTH_TOKEN` isn't in the environment. Run `setup.sh`, which
  exports it from `.env` for the install.
- **`INVALID APP_NAME` / `is an invalid APP_NAME`**: the app name must exactly
  match an entry in `frontend/available-app.mjs`.
- **API calls go to `localhost:8080` and fail**: `LOCAL_API_URL` isn't set in
  `.env`. Point it at `https://api.sandbox.jigzi.org`, or run the backend
  (`cd backend/api && cargo make dev`, which needs DB and other secrets).
- **`.env` changes not picked up**: env is read at build start, so restart
  the server.
- **Need to see console/network errors**: use the Chrome DevTools MCP
  (`chrome-devtools`, configured in `.mcp.json`) on the running app.
  It runs with `--isolated`, so each session gets its own temporary Chrome
  profile. That way several sessions don't fight over one profile lock, but
  sandbox logins aren't kept between sessions.
