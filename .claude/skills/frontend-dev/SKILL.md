---
name: frontend-dev
description: Run the right local dev servers for a page, module or JIG (task frontend:dev / frontend:dev:iframe from the repo root) and give the user the link to open. Use when someone wants to see, try, play or work on something locally ("run the memory game", "let me see the home page", "where can I try this?"), start, stop or restart the frontend dev server, preview JIGs locally, do first-time frontend setup, or fix the local .env. Runs against the sandbox API; the page rebuilds and reloads by itself on every change.
---

# Frontend dev servers

The frontend is one TypeScript project, `frontend/`, that builds one bundle per
app. You run **one dev server per app** you are working on. It builds the app,
rebuilds it on every change and reloads the page. The API is the deployed
**sandbox** API, so no backend is needed.

## 1. Setup (first time, or if anything looks off)

```
bash .claude/skills/frontend-dev/scripts/setup.sh
```

It can be run again at any time. It checks the tools (node, npm, task) and
`.env`, warns about values that belong to someone else, and installs the npm
packages if they are missing. Fix any `FAIL` lines before continuing. After a
pull that changed `frontend/package-lock.json`, run `task frontend:install`.

About `.env` (repo root, gitignored; get the team's from a teammate). Never
print or commit secret values. If you edit it for the user, change only the
non-secret address lines.

- **Personal values to change after copying a teammate's file:**
  - `LOCAL_API_AUTH_OVERRIDE`: a saved sandbox login token. If it is someone
    else's, every API call runs as them. Comment it out (then log in normally)
    or replace it with the user's own.
  - `LOCAL_CDN_MEDIA_DIR`: a local copy of the media folder. Set it to `""` if
    there is none, and run without `MEDIA=true`.
- **Must be set:** `LOCAL_API_URL`, `LOCAL_UPLOADS_URL`, `LOCAL_MEDIA_URL`,
  `LOCAL_LEGACY_URL` (values as in `.env.sample`).
- **`LOCAL_PAGES_URL_IFRAME="http://localhost:4105"`**: iframes (the player
  popup, module previews, the modules inside a JIG) load from there. If it
  points at sandbox, the iframe asks for the sandbox site's password.
- **Leave unset:** `LOCAL_PAGES_URL`, `LOCAL_FRONTEND_URL`. Otherwise links
  between pages leave localhost.

## 2. Choose what to run, and give them the link

Work out what they want to see, and run only what it needs. If the change you're
working on makes it obvious, don't ask.

| They want | Port 4104 (`task frontend:dev`) | Port 4105 (`task frontend:dev:iframe`) | Link to give |
|---|---|---|---|
| A page of the site | its app, e.g. `home`, `user`, `asset/edit` | | `http://localhost:4104/<path>`, e.g. `/` or `/asset/edit/jig-gallery` |
| A module's editor | `module/<kind>/edit` | | `http://localhost:4104/module/<kind>/edit/jig/debug` |
| A module's player | | `module/<kind>/play` | `http://localhost:4105/module/<kind>/play/jig/debug` |
| Many modules, or one without the API | | | run `task modules:dev`: `http://localhost:4107/` |
| A module's editor inside a real JIG | `asset/edit` | `module/<kind>/edit` | `http://localhost:4104/asset/edit/jig/<jig id>` |
| A whole JIG being played | | `asset/play`, with its module players built (see "Playing JIGs") | `http://localhost:4105/asset/play/jig/<jig id>`, plus `?draft=true` for the draft |

- **Prefer the `debug` pages for module work.** They use built-in sample data,
  need no login or JIG, and never save. `legacy` has no editor.
- **Real JIGs are shared data.** Edits made locally are saved to sandbox, so say
  so when you give a link to one. Those pages need a sandbox login, unless
  `LOCAL_API_AUTH_OVERRIDE` is set.
- **Reuse what's running.** Check the ports first. If you started the server
  that's in the way, swap it. If you didn't, ask.

When the ready check in section 3 passes, finish with:

- the full link
- one line on what they'll see there, and whether they need to log in
- that it reloads by itself after a change
- that you can stop it when they're done

**Give the link and stop there.** Don't open it in any browser unless they ask.

## 3. Start an app

From the repo root, run the server **in the background** (it never exits):

```
task frontend:dev APP=<app>
```

`<app>` is a directory of `frontend/src/entries` with an `index.tsx`: `home`,
`user`, `community`, `classroom`, `kids`, `admin`, `asset/edit`, `asset/play`,
`module/<kind>/edit`, `module/<kind>/play`. With `MEDIA=true` it also serves the
local copy of the media folder.

**Ready check:** the log shows `Dev server: http://localhost:4104/`, and this
returns 200:

```
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:4104/<app>
```

- **Which app an address gets:** the one whose name the path starts with;
  `home` if there is none. An address that the app itself doesn't know shows an
  empty page: the landing page is `/`, not `/home/`. All addresses are in
  `frontend/src/contract/wire/routes.ts`.
- **Either port serves every app that was built before**, but a server rebuilds
  only its own. To work on an editor and its player together, run the editor
  with `frontend:dev` and the player with `frontend:dev:iframe`.
- **To build other apps once:**
  `task frontend:bundles TARGET=local ONLY=user,module/memory/play`.
- **After a change to `.env`**, restart the server and build the other apps
  again: the values are written into the bundles.

### Playing JIGs (home, search, student code, ...)

The page opens the **`asset/play`** player in an iframe on 4105, and the player
loads each **module player** in an iframe of its own. To make **Play** work:

1. Run the page's app on 4104.
2. Build the module players, either the kinds you need or all of them. Most
   sandbox content is `legacy`:
   ```
   task frontend:bundles TARGET=local ONLY=module/legacy/play,module/memory/play
   task modules:build MODE=play
   ```
3. Run `task frontend:dev:iframe APP=asset/play` in the background.

To work **on** a module player, build `asset/play` once and run the module
player with `frontend:dev:iframe` instead.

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

After an edit, wait for the rebuild to finish in the log before testing, or
you'll be testing the old build.

Differences from a normal window: screenshots aren't high-resolution, and the
browser identifies itself as `HeadlessChrome`, which some outside sites (such as
Google sign-in) may refuse. Nobody can log in by hand, so pages that need a login
use `LOCAL_API_AUTH_OVERRIDE`. It runs with `--isolated`: each session has its
own temporary profile, and logins aren't kept. If someone wants to watch a test,
they can remove `--headless` from `.mcp.json` and restart Claude Code, without
committing that.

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

Stop the background tasks you started, by task id. Then confirm nothing is left
listening:

```
for p in 4102 4104 4105 4107; do lsof -nP -iTCP:$p -sTCP:LISTEN; done
```

Only stop servers you started. If a port is taken by something else, tell the
user rather than killing it.

## Troubleshooting

- **`no entry for <name>`**: the app name is wrong; the message lists the names.
- **Empty page, no error**: the app has no page at that address (`/home/`
  instead of `/`).
- **A 404 that says the app is not built**: run the command it gives.
- **`<panic-message>` instead of the page**: the code met data it did not
  expect. The console says where; see `documentation/docs/frontend/crashes.md`.
- **API calls go to `localhost:8080` and fail**: `LOCAL_API_URL` isn't set. To
  run the backend instead, see `documentation/docs/getting-started/backend.md`.
- **Sign-in box for `https://sandbox.jigzi.org` when playing a JIG**:
  `LOCAL_PAGES_URL_IFRAME` isn't `http://localhost:4105` (run `setup.sh`), or
  the server was started before it was set.
- **Legacy player: "Oops! There is a problem"** after a failed request to
  `localhost:4106`: `LOCAL_LEGACY_URL` is unset.
- **Firebase `403 PERMISSION_DENIED` (analytics/installations) and a 401 on
  `/v1/user/me/profile`** in the console: expected on localhost when logged
  out, and harmless.
- **`Could not find Google Chrome executable` on WSL**: Chrome isn't installed
  inside WSL. See "Automated tests in Chrome".
