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

With any `*-no-media` task, also run the elements server **in the background**
(it never exits):

```
bash .claude/skills/frontend-dev/scripts/serve-elements.sh
```

Every app's dev page loads its web components from
`http://localhost:4103/<app>/custom-elements.js`, but only the media server
(`local-main`, `local-iframe-with-media`) serves port 4103. Without this
script the `-no-media` tasks give a **blank page** and a
`net::ERR_CONNECTION_REFUSED` for `custom-elements.js`. Start one copy even
if you run two apps (main + iframe); the script exits if 4103 is already
taken.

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

Also check that the elements server is up:
`curl -s -o /dev/null -w '%{http_code}\n' http://localhost:4103/<app>/custom-elements.js`.

**Which URL to open:** the dev server answers almost every path with the
running app's `index.html`, so the URL decides only which **route** the app
renders. Open a path that `Route::from_url` in
`frontend/apps/crates/utils/src/routes.rs` matches. For `home`, the landing
page is **http://localhost:4104/**, and `/home/search`, `/home/pricing` and so
on are its other pages. `http://localhost:4104/home/` matches no route and
renders an **empty page with no console error**. For other apps, look up their
routes there (e.g. `/user/login`, `/asset/edit/...`).

Only one `local-main*` app at a time, since they share port 4104. To work
on a module editor and its player together, run the editor with
`local-main-no-media` and the player with `local-iframe` in parallel.

## 3. Stop

Stop the background tasks you started, by task id: the app server(s) and the
elements server. Then confirm nothing is left listening:

```
for p in 4103 4104 4105 35729; do lsof -nP -iTCP:$p -sTCP:LISTEN; done
```

(35729 is the live-reload server.)

Only stop servers you started. If a port is taken by something else, tell the
user rather than killing it.

## Troubleshooting

- **Blank white page**: if `custom-elements.js` failed to load, the elements
  server isn't running (see section 2). If it loaded and `#root` holds only an
  empty `<main>`, the URL doesn't match a route (e.g. `/home/` instead of `/`).
- **`WebAssembly.instantiateStreaming(): ... fell off end` on first load**:
  the page fetched the `.wasm` file while a build was still writing it. Reload
  once the log shows `waiting for changes...`.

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
