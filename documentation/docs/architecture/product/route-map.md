---
hide:
  - toc
---

# Route map

The pages server matches the URL, picks a bundle name and returns an HTML shell that loads `{frontend}/{bundle}/js/index.js` plus that bundle's custom elements. The WASM app then routes inside itself with the Route enum in utils. Renaming or splitting a bundle means changing `routes.rs`, the Route enum and the CI build matrix together.

Related: [Architecture](../index.md) · [Signed iframe](../how-it-runs/signed-iframe.md) · [Local, sandbox and release](../operations/environments.md)

[![Route map](../../assets/diagrams/route-map-request-flow.drawio.svg)](../../assets/diagrams/route-map-request-flow.drawio.svg)

*Editable: open the .drawio.svg file in draw.io.*

| URL | Bundle | Notes |
|---|---|---|
| `/`, `/home/…` | home | home, search, pricing, help |
| `/user/…` | user | sign-in, sign-up, settings, subscribe; shell adds Firebase and Google Maps |
| `/community/…` | community | circles, members; shell adds Google Maps |
| `/classroom/…` | classroom | a teacher's JIG codes and their results |
| `/kids/…` | kids | KidZone: student sign-in, home and studio, family links (`/kids/family`), and play codes |
| `/admin/…` | admin | curation, images, categories, locale, users, schools |
| `/asset/edit/…` | `asset/edit` | gallery, studio and the JIG / playlist / course / resource editors; hosts module editor iframes |
| `/asset/edit/jig/{id}/ai-creator`, `/asset/edit/jig/{id}/question-bank`, `/asset/edit/jig/{id}/assess-review` | `asset/edit` | in the JIG editor: the AI Creator panel (only while the JIG has no modules, or its build is unfinished), and an Assess & Review JIG's question bank and settings |
| `/asset/edit/ai-creator[/job/{id}\|/debug]` | `asset/edit` | the AI Creator from Home and the Studio: the editor of a JIG that the first answer creates; `job` is an old link that goes to the build's JIG, `debug` is a mock chat for development |
| `/asset/play/…` | `asset/play` | JIG, playlist and course players; signature check, embedding rule, link-preview metadata from the DB |
| `/module/{kind}/{edit\|play}/…` | `module/{kind}/{edit\|play}` | for JIGs, only inside a same-host iframe |
| `/legacy/play/{jig}[/{module}]` | `legacy/play` | old imported JIGs; CI no longer builds a bundle by this name (only `module/legacy`) |
| `/jig/{kind}/…` | (redirect) | old URLs, 301 to `/asset/{kind}/jig/…` |
| `/dev/…` | `dev/…` | scratch pages for development |
| `/plans` | (redirect) | to `jewishinteractive.org/plans` |
| `/no-auth`, `/info`, `/epoch` | (server pages) | plain pages; `/epoch` returns the server's start time |
| `/service-worker.js`, `/manifest.json`, icons | (pass-through) | fetched from the frontend bucket's `/static` folder and cached for 60 s |
| `/static/…` | (files) | the pages server's own public folder |
| anything else | (404 page) |  |

!!! note "Every shell loads"
    **Every shell loads** the app's own `custom-elements.js`, Stripe.js and Hotjar. Release adds Google Tag Manager, and HubSpot except on play, [module](glossary.md#module) and legacy pages.

!!! note "Server-side rules"
    **Server-side rules** live here too: the www → bare-domain redirect, sandbox Basic auth, play-link signatures and the [JIG](glossary.md#jig) embedding rule.

!!! note "Local dev"
    **Local dev** has no pages server: the rollup dev server answers any path under an app with `dist/{app}/index.html`.

## Where this lives in the code

- [`backend/pages/src/server/routes.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/pages/src/server/routes.rs)
- [`backend/pages/src/templates/spa.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/pages/src/templates/spa.rs) (`SpaPage`, `spa_template`)
- [`backend/pages/templates/spa.html`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/pages/templates/spa.html)
- [`backend/pages/src/templates/passthrough.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/pages/src/templates/passthrough.rs)
- [`backend/pages/src/server.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/pages/src/server.rs)
- [`frontend/apps/crates/utils/src/routes.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/apps/crates/utils/src/routes.rs)
- [`frontend/apps/rollup.local.mjs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/apps/rollup.local.mjs)

*Checked against the code at commit 3f232e6 (2026-12-17).*
