# Directory structure

What's in each top-level folder of the repo.
{ .lead }

* `backend`: servers and tools that run on Google Cloud
    - `api`: the main API server (Rust, actix-web, sqlx), serving `/v1/...`
    - `pages`: the HTML server (Rust, askama) that renders each SPA's page and checks signed asset URLs
    - `ji_core`: library shared by the backend servers (settings, URL signing, etc.)
    - `fastly-purge`: Cloud Function that purges the Fastly CDN when files change in a bucket
    - `screenshot`: Cloud Functions (Node, puppeteer) that render module screenshots, queued through Cloud Tasks; results are announced through Firestore
    - `html-packages`: Cloud Functions (Node, puppeteer) that serve and test [Custom Activities](../architecture/how-it-runs/html-packages.md), with example packages
    - `util`: one-off maintenance tools (`media-refresh`, `s3-key-migrate`, `cloud-fn-sticker-resize`)
    - `script`: a vendored copy of `ephemeralpg` (`pg_tmp.sh`, a throwaway Postgres); nothing in the repo calls it

* `build-utils`: project-wide tools (local database in `db_local`, batch scripts, legacy player tooling)

* `documentation`: this book ([Zensical](https://zensical.org); see the [Welcome page](../index.md#about-this-book))

* `frontend`: the browser side, one TypeScript project ([Layout and build](../frontend/layout.md) has the details)
    - `src`: the pages, the module editors and players, and what they share (SolidJS)
    - `static`: files served as they are (icons, `manifest.json`, ...)
    - `config`: themes and fonts (`themes.json`, `fonts.json`)
    - `dev`: the dev server and the module page
    - `build-utils`: the build and check scripts, and the CORS settings of the buckets

* `taskfiles`: the tasks behind `Taskfile.yml`, one file per area

* `shared`: code shared between frontend and backend
    - `rust`: the `shared` crate (API endpoints, request/response types, domain types, config)
    - `macros`: procedural macros used by `shared` and `backend/api`

* `localization`: git submodule (`ji-cloud-localization`), unused since 2021, see [Localization](localization.md)

* `.env` (git-ignored): local settings and secrets. Get the team copy from a teammate; `.env.sample` lists the variables but has no secret values. See [.env](../getting-started/env.md).
