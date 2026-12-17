# Running apps

Each frontend app is its own single-page app with its own dev server. The server watches the app's Rust code and its elements, rebuilds, and reloads the browser.
{ .lead }

!!! tip
    Claude Code's `frontend-dev` skill (`.claude/skills/frontend-dev/SKILL.md`) can do all of this for you, and its troubleshooting section covers the common problems.

## Quick start

To run the home page:

```sh
cd frontend/apps
cargo make local-main-no-media home
```

In a second terminal, from the repo root, serve the web components:

```sh
bash .claude/skills/frontend-dev/scripts/serve-elements.sh
```

The first build takes a minute or two. When the log says `waiting for changes...`, open <http://localhost:4104/>.

## Tasks and apps

Run `cargo make <task> <app>` in `frontend/apps`.

| Task | Port | Use it for |
|---|---|---|
| `local-main-no-media` | 4104 | Most work. Media comes from `media.jigzi.org`. |
| `local-main` | 4104 | The same, plus a local media server on port 4102 (needs `LOCAL_CDN_MEDIA_DIR`). |
| `local-iframe` | 4105 | A second app shown in an iframe, such as the JIG player or a module player. |
| `local-iframe-with-media` | 4105 | The same, plus the local media server. |

`<app>` is a name from [`frontend/available-app.mjs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/available-app.mjs), such as `home`, `user`, `asset/edit`, `asset/play` or `module/memory/edit`. Modules follow the pattern `module/<kind>/edit` and `module/<kind>/play`. `dev/scratch/001` is a scratch app for experiments.

!!! warning "Blank page?"
    - Pages load their web components from `http://localhost:4103/<app>/custom-elements.js`. Only the media server serves that port, so with the `-no-media` tasks you must also run `serve-elements.sh` (see [Quick start](#quick-start)).
    - The URL chooses a route inside the app, so open a path the app handles (`Route::from_url` in `frontend/apps/crates/utils/src/routes.rs`). For `home` that's `/`; `/home/` shows an empty page.

## Playing JIGs locally

The JIG player opens in an iframe, which loads from `LOCAL_PAGES_URL_IFRAME` (`http://localhost:4105`). The player in turn loads a separate app for each module, so playing a JIG takes three steps:

1. Run the page you're on, such as `home`, on port 4104 as above.
2. Run the player on port 4105:

    ```sh
    cargo make local-iframe asset/play
    ```

3. Build the module players once. A dev server also serves any app already built into `frontend/apps/dist`, but only rebuilds its own:

    ```sh
    # From the repo root. Most sandbox content is "legacy"; --players builds all of them (about 20 minutes)
    bash .claude/skills/frontend-dev/scripts/build-apps.sh module/legacy/play
    ```

## Working on a module without the database

Every module editor and player has a debug route that loads built-in sample data and never saves:

| Open | Run it with |
|---|---|
| `http://localhost:4104/module/<kind>/edit/jig/debug` | `cargo make local-main-no-media module/<kind>/edit` |
| `http://localhost:4105/module/<kind>/play/jig/debug` | `cargo make local-iframe module/<kind>/play` |

The sample data is in each module's `debug.rs`, for example `frontend/apps/crates/entry/module/memory/edit/src/debug.rs`.

## Storybook

Storybook is no longer maintained. If you need it anyway, run `npm start` in `frontend/storybook`, or `npm run start:nomedia` without the local media server.
