# Running apps

The site is a set of single-page apps. You run the one you work on. The dev server builds it, rebuilds it when you save a file, and reloads the page.
{ .lead }

!!! tip
    Claude Code's `frontend-dev` skill (`.claude/skills/frontend-dev/SKILL.md`) can do all of this for you.

## Quick start

To run the home page, from the repo root:

```sh
task frontend:dev APP=home
```

When the log says `Dev server: http://localhost:4104/`, open <http://localhost:4104/>. Change a file under `frontend/src`, and the page reloads by itself. Ctrl-C stops the server.

## Tasks and apps

| Task | Port | Use it for |
|---|---|---|
| `task frontend:dev APP=<app>` | 4104 | most work |
| `task frontend:dev:iframe APP=<app>` | 4105 | a second app that is shown in an iframe, such as the JIG player or a module player |
| `task modules:dev` | 4107 | any module editor or player on sample data, without an API ([more](../frontend/layout.md#every-module-by-hand)) |

`<app>` is a directory of [`frontend/src/entries`](https://github.com/ji-devs/ji-cloud/tree/sandbox/frontend/src/entries) with an `index.tsx`: `home`, `user`, `community`, `classroom`, `kids`, `admin`, `asset/edit`, `asset/play`, `module/<kind>/edit` or `module/<kind>/play`.

Media comes from the address in `LOCAL_MEDIA_URL`, which is `media.jigzi.org` in `.env.sample`. To use a local copy of the media folder instead, set `LOCAL_CDN_MEDIA_DIR` to the folder and `LOCAL_MEDIA_URL=http://localhost:4102`, and add `MEDIA=true` to the task: it then also serves the folder on port 4102.

### Which address to open

The first part of the address picks the app, and the app picks the page: `/user/login` opens `user`, `/module/memory/play/jig/debug` opens `module/memory/play`, and anything else opens `home`. The addresses of an app are in its router, for example `frontend/src/pages/user/router.tsx`, and all of them are listed in `frontend/src/contract/wire/routes.ts`. An address that the app doesn't know shows an empty page, for example `/home/` (the landing page is `/`).

### Signing in as a student

Students sign in with a cookie, and a browser doesn't keep one that another site sets, such as the sandbox API for a page on `localhost`. So on the dev server the students' pages (`/kids`) send their API requests to `/local-api` on the dev server itself, which passes them on to the API of `LOCAL_API_URL` and makes the cookies local (`frontend/dev/server/api-proxy.ts`). There is nothing to set up. The other apps call the API directly.

### More than one app

A dev server rebuilds only the app it was started with. But it serves every app that was built before, whichever port you use. To build others once:

```sh
task frontend:bundles TARGET=local ONLY=user,module/memory/play
```

An app that isn't built answers with a 404 and the command that builds it. To have several apps rebuild on every change, run one `task frontend:bundles:watch BUNDLE=<app>` for each, and one `task frontend:bundles:serve`.

The values of `.env` are read when a build starts. After a change to it, restart the server and build the other apps again.

## Playing JIGs locally

The JIG player opens in an iframe, which loads from `LOCAL_PAGES_URL_IFRAME` (`http://localhost:4105`). The player loads a separate app for each module, so there are three steps:

1. Run the page you're on, such as `home`, on port 4104 as above.
2. Build the module players once. Most sandbox content is `legacy`:

    ```sh
    task frontend:bundles TARGET=local ONLY=module/legacy/play
    task modules:build MODE=play     # or all of them
    ```

3. Run the player on port 4105:

    ```sh
    task frontend:dev:iframe APP=asset/play
    ```

## Working on a module without the database

`task modules:dev` lists every module editor and player at <http://localhost:4107/>.

Every module editor and player also has a debug page that loads built-in sample data and never saves:

| Open | Run it with |
|---|---|
| `http://localhost:4104/module/<kind>/edit/jig/debug` | `task frontend:dev APP=module/<kind>/edit` |
| `http://localhost:4105/module/<kind>/play/jig/debug` | `task frontend:dev:iframe APP=module/<kind>/play` |

The sample data is in each kind's `debug.ts`, for example `frontend/src/module/kinds/memory/edit/debug.ts`. The legacy kind has no editor: its page stays blank.

## Checking your work

```sh
task frontend:check          # types and source rules
task test -- kinds/memory    # the unit tests whose path contains "kinds/memory"
```

More in [Tests](../frontend/layout.md#tests). [From code to deploy](../frontend/pipeline.md) shows how a change reaches the site.

## When something goes wrong

| What you see | Why |
|---|---|
| `no entry for <name> (entries: ...)` | the app name is wrong; the message lists the right ones |
| An empty page | the app has no page at that address |
| Text that says the app is not built | build it with the command in the text |
| API calls go to `localhost:8080` and fail | `LOCAL_API_URL` isn't set in `.env` |
| `The API at ... cannot be reached` on `/kids` | the API of `LOCAL_API_URL` isn't running, or the dev server was started before `.env` was changed |
| A sign-in box for `sandbox.jigzi.org` when you play a JIG | `LOCAL_PAGES_URL_IFRAME` isn't `http://localhost:4105` |
| A legacy JIG shows "Oops! There is a problem", after a failed request to `localhost:4106` | `LOCAL_LEGACY_URL` isn't set in `.env` |
| `<panic-message>` instead of the page | the code met data it did not expect; the console says where ([Crashes](../frontend/crashes.md)) |

*Checked against the code on 2026-12-25.*
