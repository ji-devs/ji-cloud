# Directory structure

What's in each top-level folder of the repo.
{ .lead }

* `backend`: servers and tools that run on Google Cloud
    - `api`: the main API server (Rust, actix-web, sqlx), serving `/v1/...`
    - `pages`: the HTML server (Rust, askama) that renders each SPA's page and checks signed asset URLs
    - `ji_core`: library shared by the backend servers (settings, URL signing, etc.)
    - `fastly-purge`: Cloud Function that purges the Fastly CDN when files change in a bucket
    - `screenshot`: Cloud Functions (Node, puppeteer) that render module screenshots, queued through Cloud Tasks; results are announced through Firestore
    - `util`: one-off maintenance tools (`media-refresh`, `s3-key-migrate`, `cloud-fn-sticker-resize`)
    - `script`: a vendored copy of `ephemeralpg` (`pg_tmp.sh`, a throwaway Postgres); nothing in the repo calls it

* `build-utils`: project-wide tools (local database in `db_local`, batch scripts, legacy player tooling)

* `documentation`: this book ([Zensical](https://zensical.org); see the [Welcome page](../index.md#about-this-book))

* `frontend`: the browser side
    - `apps`: the SPAs, written in Rust with [dominator](https://github.com/Pauan/rust-dominator) and compiled to Wasm
        - `crates/entry`: one crate per app (`home`, `user`, `asset/edit`, `module/memory/play`, ...)
        - `crates/components`: UI components shared between apps
        - `crates/utils`: shared utilities (routes, API helpers, settings, themes, ...)
    - `elements`: custom elements ("web components") written with lit-element, bundled per app
    - `build-utils`: dev-time tools (writes each app's dev `index.html`, local media server, CORS configs)
    - `config`: frontend config shared by Rust and TypeScript (`themes.json`, `fonts.json`, `constants.js`)
    - `ts-utils`: TypeScript utilities used by `elements` and `storybook`
    - `playwright`: end-to-end tests (untouched since 2022)
    - `storybook`: Storybook for the elements (not maintained, see [Elements and Stories](../frontend/elements/index.md))
    - `available-app.mjs`: the list of valid app names

* `shared`: code shared between frontend and backend
    - `rust`: the `shared` crate (API endpoints, request/response types, domain types, config)
    - `macros`: procedural macros used by `shared` and `backend/api`

* `localization`: git submodule (`ji-cloud-localization`), unused since 2021, see [Localization](localization.md)

* `.env` (git-ignored): local settings and secrets. Get the team copy from a teammate; `.env.sample` lists the variables but has no secret values. See [.env](../getting-started/env.md).
