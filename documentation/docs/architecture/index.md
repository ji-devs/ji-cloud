---
hide:
  - toc
---

# Architecture

Single-page apps in TypeScript (SolidJS) get their HTML shell from the pages server, load their code and media from storage buckets behind Fastly, and talk to one Rust API that owns Postgres and the outside services. A shared Rust crate defines the API contract; the TypeScript side of it is generated. Node cloud functions render thumbnails, purge the CDN, and test and serve Custom Activities. Sandbox and release are separate, identical stacks in two Google Cloud projects.

Related: [Route map](product/route-map.md) · [Build and deploy](operations/build-and-deploy.md) · [Code dependencies](code/crate-dependencies.md)

[![Architecture](../assets/diagrams/architecture.drawio.svg)](../assets/diagrams/architecture.drawio.svg)

*Editable: open the .drawio.svg file in draw.io.*

!!! note "Source"
    That Fastly fronts only the storage buckets comes from the old setup notes and a comment in `backend/pages/src/server.rs`.

## Where to go next

**How it runs**

- [Signed iframe](how-it-runs/signed-iframe.md): JIGs, playlists and courses play inside an iframe at `/asset/play/…`, and that URL carries player settings (student mode, scoring, quota).
- [Auth](how-it-runs/auth.md): Signing in creates a session row and returns an encrypted PASETO token in an HttpOnly cookie, plus a CSRF value the app keeps in `localStorage`.
- [Draft and live](how-it-runs/draft-and-live.md): Editors only ever touch the draft.
- [Media and uploads](how-it-runs/media-and-uploads.md): Media reaches the product three ways: stock art synced from a Dropbox folder, uploads that pass through the API, and web images imported by URL.
- [Custom Activities](how-it-runs/html-packages.md): A module that plays a folder of web files uploaded by a creator, blocked from the internet and checked by an AI before it can be played.
- [Search](how-it-runs/search.md): Postgres is the source of truth and Algolia is a copy.

**Product rules**

- [Glossary](product/glossary.md): The domain terms that show up in type names, table names and URLs, with where each one lives.
- [Billing and plans](product/billing-and-plans.md): Three tiers, Free, Basic and Pro, come from an account's Stripe subscription or an admin override.
- [JIG codes and student play](product/jig-codes.md): A teacher turns a JIG into a 6-digit code.
- [Route map](product/route-map.md): The pages server matches the URL, picks a bundle name and returns an HTML shell that loads `{frontend}/{bundle}/js/index.js`.
- [API contract map](product/api-contract-map.md): 334 endpoints are defined once in `shared/rust/src/api/endpoints` as `ApiEndpoint` types (request, response, path, error, method).

**Code structure**

- [Code dependencies](code/crate-dependencies.md): The frontend bundles, the two servers and the shared crate, and which part depends on which.
- [Database model](code/database-model.md): The tables and how they relate. The API applies pending migrations itself at every start.
- [Module framework](code/module-framework.md): Every module editor is the same generic state machine, `GenericState`, filled in with the module's own types.
- [Developing a module](code/module-development.md): Each activity is a pair of apps, an editor and a player, built on shared module frameworks so steps, undo history, autosave and scoring come for free.

**Operations**

- [Local, sandbox and release](operations/environments.md): The same code builds for three targets.
- [Build and deploy](operations/build-and-deploy.md): Nothing deploys from a laptop in normal work.
- [Background jobs](operations/background-jobs.md): Several things happen outside any user request: Cloud Scheduler calls sync search and translations, Node functions render thumbnails and purge the CDN, and database triggers update flags on every write.
- [Risk map](operations/risk-map.md): What breaks easily, and what would catch it.

## Where this lives in the code

- [`shared/rust/src/config.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/shared/rust/src/config.rs) (every URL and bucket per environment)
- [`backend/api/src/http.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/http.rs) (API app and route registration)
- [`backend/pages/src/server.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/pages/src/server.rs) (comment explaining there is no load balancer in front of Cloud Run)
- [`backend/pages/templates/spa.html`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/pages/templates/spa.html) (third-party scripts in the HTML shell)
- [`backend/fastly-purge/index.js`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/fastly-purge/index.js)
- [`backend/screenshot/index.js`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/screenshot/index.js)
- [`taskfiles/deploy.yml`](https://github.com/ji-devs/ji-cloud/blob/sandbox/taskfiles/deploy.yml) (deploy targets)

*Checked against the code on 2026-12-25.*

## About

This section was ported from an [architecture whiteboard](https://claude.ai/artifact/EAUwN6TjvoB33kfBXH6bWv). The `.drawio.svg` files in `documentation/docs/assets/diagrams/` are now the source of truth for the diagrams: edit them in draw.io.
