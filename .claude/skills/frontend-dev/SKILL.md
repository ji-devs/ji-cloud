---
name: frontend-dev
description: Run the right local dev servers for a page, module or JIG and give the user the link to open. Use when someone wants to see, try, play or work on something locally ("run the memory game", "let me see the home page", "where can I try this?"), start, stop or restart the frontend dev server, preview JIGs locally, do first-time frontend setup, or fix the local .env. Runs against the sandbox API with live rebuild/reload.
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
  - `LOCAL_CDN_MEDIA_DIR`: path to a local copy of the media folder
    (`ji-cloud-media`). Set it to `""` if you don't have one, and use the
    `*-no-media` tasks.
- **Must be set for frontend-only work:** `LOCAL_API_URL`,
  `LOCAL_UPLOADS_URL`, `LOCAL_MEDIA_URL`, `LOCAL_LEGACY_URL` (values as in
  `.env.sample`). Without `LOCAL_LEGACY_URL`, legacy JIGs fetch their slides
  from `localhost:4106`, and the legacy player panics in `base/state.rs`.
- **`LOCAL_PAGES_URL_IFRAME="http://localhost:4105"`**: iframes (the JIG/
  playlist player popup, module previews in the editors, the module players
  inside `asset/play`) load from the `local-iframe` server. If it points at
  sandbox, the iframe asks for the sandbox site's password. Setup fails if it's
  set to anything else.
- **Leave unset:** `LOCAL_PAGES_URL`, `LOCAL_FRONTEND_URL`. If they're set,
  links between apps go to sandbox instead of staying on localhost.

If you edit `.env` for the user, change only these non-secret URL lines.
- Tools: `cargo-make` (`cargo install cargo-make`), node/npm. The Rust nightly
  toolchain comes from `rust-toolchain.toml`.

## 2. Choose what to run, and give them the link

Work out what they want to see, and run only what it needs. If the change you're
working on makes it obvious, don't ask.

| They want | Port 4104 (`local-main-no-media`) | Port 4105 (`local-iframe`) | Link to give |
|---|---|---|---|
| A page of the site | its app, e.g. `home`, `user`, `asset/edit` | | `http://localhost:4104/<path>`, e.g. `/` or `/asset/edit/jig-gallery` |
| A module's editor | `module/<kind>/edit` | | `http://localhost:4104/module/<kind>/edit/jig/debug` |
| A module's player | | `module/<kind>/play` | `http://localhost:4105/module/<kind>/play/jig/debug` |
| A module's editor inside a real JIG | `asset/edit` | `module/<kind>/edit` | `http://localhost:4104/asset/edit/jig/<jig id>` |
| A whole JIG being played | | `asset/play`, with its module players built (see "Playing JIGs") | `http://localhost:4105/asset/play/jig/<jig id>`, plus `?draft=true` for the draft |

Every row also needs the elements server (section 3).

- **Prefer the `debug` pages for module work.** They use built-in sample data,
  need no login or JIG, and never save. `legacy` has no debug editor.
- **Real JIGs are shared data.** Edits made locally are saved to sandbox, so say
  so when you give a link to one. Those pages need a sandbox login, unless
  `LOCAL_API_AUTH_OVERRIDE` is set.
- **Reuse what's running.** Check the ports first. If you started the server
  that's in the way, swap it. If you didn't, ask.

When the ready checks in section 3 pass, finish with:

- the full link
- one line on what they'll see there, and whether they need to log in
- that it reloads by itself after a change
- that you can stop it when they're done

**Give the link and stop there.** Don't open it in any browser unless they ask.

## 3. Start an app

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
| `local-main` | 4104 | yes (4102) | only with a local copy of the media folder |
| `local-iframe` | 4105 | no | a second app that is embedded in an iframe, e.g. `module/*/play` inside `module/*/edit` |
| `local-iframe-with-media` | 4105 | yes | same, with local media |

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

**What a dev server serves:** everything under `frontend/apps/dist/`. For a
path that isn't a file, it picks the app by URL prefix (`/asset/play/...` →
`dist/asset/play/index.html`; anything without a matching prefix → `home`).
So **either** server can serve any app that has been built into `dist`. But
each server **rebuilds only the app it was started with**, and an app that
was never built gives `File doesn't exist. You might have to build this entry
first` (404).

**Which URL to open:** within an app, the URL decides only which **route**
it renders. Open a path that `Route::from_url` in
`frontend/apps/crates/utils/src/routes.rs` matches. For `home`, the landing
page is **http://localhost:4104/**, and `/home/search`, `/home/pricing` and so
on are its other pages. `http://localhost:4104/home/` matches no route and
renders an **empty page with no console error**. For other apps, look up their
routes there (e.g. `/user/login`, `/asset/edit/...`).

Only one `local-main*` app at a time, since they share port 4104. To work
on a module editor and its player together, run the editor with
`local-main-no-media` and the player with `local-iframe` in parallel.

### Playing JIGs (home, search, student code, …)

Playing a JIG goes through three apps: the page (e.g. `home`) opens the
**`asset/play`** player in an iframe on 4105, and the player loads each
**module player** (`module/<kind>/play`, e.g. `module/legacy/play`) in an
iframe on the same origin. To make **Play** work:

1. Run the page app on 4104 (as above), then `asset/play` on 4105 **in the
   background**. Start it after the first server says `waiting for
   changes...`, so the two first builds don't contend:
   ```
   cd frontend/apps && cargo make local-iframe asset/play
   ```
   Ready check: `curl -s -o /dev/null -w '%{http_code}\n' http://localhost:4105/asset/play/`.
   Its live reload falls back to port 35730 on its own.
2. Build the module players once (no watcher, no server; ~1–2 min each),
   either the kinds you need or all of them (~20+ min):
   ```
   bash .claude/skills/frontend-dev/scripts/build-apps.sh module/legacy/play module/memory/play
   bash .claude/skills/frontend-dev/scripts/build-apps.sh --players
   ```
   Most sandbox content is `legacy`. To find which ones are missing, open a
   JIG and look for 404s on `localhost:4105/module/<kind>/play/...` in the
   network list. They stay in `dist` across restarts. Re-run the script for an
   app after changing its code or `.env`, since these builds aren't watched.

To work **on** a module player, run it with `local-iframe` instead of
`asset/play`. The pre-built `asset/play` in `dist` keeps working from either
server.

The API signs the player URL with its own host (`sandbox.jigzi.org`). The
player popup keeps only the path and query and swaps in
`LOCAL_PAGES_URL_IFRAME`
(`frontend/apps/crates/components/src/player_popup/dom.rs`). The signature
covers only the path and query, and the local server doesn't check it anyway.

### Automated tests in Chrome

The Chrome DevTools MCP (`chrome-devtools`, configured in `.mcp.json`) is only
for tests **you** run: clicking, typing, and reading the console and network.
It runs the installed Chrome with `--headless`, so there's no window and the user
can't see what it does. Share screenshots when they help.

- Use it only when the user asked you to test or investigate in the browser, or
  agreed when you offered. The `user-tester` agent's run before a pull request
  doesn't need asking.
- Never use it to show them a page or let them try something. Give them the link
  for their own browser instead.
- Real JIGs save to sandbox. Test on `debug` pages, or don't change anything.

After an edit, wait for the rebuild to finish (`waiting for changes...` in the
log) before testing, or you'll be testing the old build.

Differences from a normal window: screenshots aren't high-resolution, and the
browser identifies itself as `HeadlessChrome`, which some outside sites (such as
Google sign-in) may refuse. Nobody can log in by hand, so pages that need a login
use `LOCAL_API_AUTH_OVERRIDE`. If someone wants to watch a test, they can remove
`--headless` from `.mcp.json` and restart Claude Code, without committing that.

- **macOS / Linux:** it uses the Chrome already installed on the machine.
- **Windows (WSL2):** the MCP runs inside WSL, so Chrome must be installed
  **inside WSL** too; Chrome on Windows isn't found. Installing needs the
  user's password, so ask them to run this in their WSL terminal
  (Ubuntu/Debian, x64):
  ```
  wget -O /tmp/chrome.deb https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb && sudo apt install -y /tmp/chrome.deb
  ```
  The user can test in their normal Windows Chrome at the same `localhost` URL;
  logins aren't shared between the two.

## 4. Stop

Stop the background tasks you started, by task id: the app server(s) and the
elements server. Then confirm nothing is left listening:

```
for p in 4103 4104 4105 35729 35730; do lsof -nP -iTCP:$p -sTCP:LISTEN; done
```

(35729/35730 are the live-reload servers of the first and second app
server.)

Only stop servers you started. If a port is taken by something else, tell the
user rather than killing it.

## Troubleshooting

- **Blank white page**: if `custom-elements.js` failed to load, the elements
  server isn't running (see section 3). If it loaded and `#root` holds only an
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
  (`cd backend/api && cargo make dev`, which needs a DB and other settings;
  see `documentation/docs/getting-started/backend.md`).
- **`.env` changes not picked up**: env is read at build start, so restart
  the server, and re-run `build-apps.sh` for apps built with it.
- **Sign-in box for `https://sandbox.jigzi.org` when playing a JIG**:
  `LOCAL_PAGES_URL_IFRAME` isn't `http://localhost:4105` (run `setup.sh`), or
  the server was started before it was set.
- **`File doesn't exist. You might have to build this entry first` inside the
  player**: that module player isn't built. See "Playing JIGs".
- **Legacy player: "Oops! There is a problem" / panic in
  `module/legacy/play/src/base/state.rs`**, after a failed request to
  `localhost:4106`: `LOCAL_LEGACY_URL` is unset.
- **Firebase `403 PERMISSION_DENIED` (analytics/installations) and a 401 on
  `/v1/user/me/profile`** in the console: expected on localhost when logged
  out, and harmless.
- **Need to see console/network errors**: use the Chrome DevTools MCP (see
  "Automated tests in Chrome"), or ask the user to copy them from their browser.
  It runs with `--isolated`, so each session gets its own temporary Chrome
  profile. That way several sessions don't fight over one profile lock, but
  sandbox logins aren't kept between sessions.
- **`Could not find Google Chrome executable` on WSL**: Chrome isn't installed
  inside WSL. See "Automated tests in Chrome".
