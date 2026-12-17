# Dev mode commands

Each frontend app is its own SPA. You run a dev server for the app you're working on; it watches the Rust code and the elements, rebuilds, and live-reloads the browser. For frontend-only work the apps talk to the deployed **sandbox** API (`LOCAL_API_URL` in `.env`), so no local backend is needed.

The full, tested walkthrough (including troubleshooting) is the Claude Code skill in `.claude/skills/frontend-dev/SKILL.md`. Its `scripts/setup.sh` checks your tools and `.env`.

## Start an app

Inside `frontend/apps`:

```
cargo make [task] [app]
```

| Task | Port | Use for |
|---|---|---|
| `local-main-no-media` | 4104 | the usual choice; media comes from `media.jigzi.org` |
| `local-main` | 4104 | same, plus the local media server (port 4102, needs `LOCAL_CDN_MEDIA_DIR`) |
| `local-iframe` | 4105 | a second app that is shown in an iframe (the JIG player, module players) |
| `local-iframe-with-media` | 4105 | same, plus the local media server |

`app` is one of the names in [`frontend/available-app.mjs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/available-app.mjs), e.g. `home`, `user`, `asset/edit`, `asset/play`, `module/memory/edit`. Modules follow `module/{kind}/{edit|play}`. `dev/scratch/001` is a scratch app for trying things out.

The pages load their web components from `http://localhost:4103/<app>/custom-elements.js`. Only the media server serves that port, so with the `-no-media` tasks also run `bash .claude/skills/frontend-dev/scripts/serve-elements.sh`.

The page URL picks the route inside the app, so open a path that the app handles (see `Route::from_url` in `frontend/apps/crates/utils/src/routes.rs`). For `home`, that's `http://localhost:4104/`.

## Iframes: players and previews

Iframes (the JIG player popup, module previews in the editors) load from `LOCAL_PAGES_URL_IFRAME`, which should be `http://localhost:4105`. Run the embedded app there with `local-iframe`, e.g. `cargo make local-iframe asset/play`.

Either dev server also serves any other app that has already been built into `frontend/apps/dist`, but rebuilds only its own. The JIG player loads module players (`module/<kind>/play`) in turn, so build those once with `bash .claude/skills/frontend-dev/scripts/build-apps.sh module/legacy/play` (or `--players` for all of them).

## Working on a module without the database

Each module editor and player has a debug route that loads built-in sample data and never saves:

- `http://localhost:4104/module/<kind>/edit/jig/debug` (run the editor with `local-main-no-media`)
- `http://localhost:4105/module/<kind>/play/jig/debug` (run the player with `local-iframe`)

The sample data is in each module's `debug.rs`, e.g. `frontend/apps/crates/entry/module/memory/edit/src/debug.rs`.

## Storybook

Storybook is not maintained (no changes since 2024 and its deploy workflow is disabled). If you need it, `npm start` in `frontend/storybook` (or `npm run start:nomedia` without the local media server).
