---
hide:
  - toc
---

# Route map

The pages server matches the URL, picks a bundle name and returns an HTML shell that loads `{frontend}/{bundle}/js/index.js`. The app then picks its page from the same URL (`routeFromUrl`). Renaming or splitting a bundle means changing the pages server's `routes.rs`, `frontend/src/contract/wire/routes.ts`, the directory in `frontend/src/entries` and the CI build matrix together.

Related: [Architecture](../index.md) · [Signed iframe](../how-it-runs/signed-iframe.md) · [Local, sandbox and release](../operations/environments.md)

[![Route map](../../assets/diagrams/route-map-request-flow.drawio.svg)](../../assets/diagrams/route-map-request-flow.drawio.svg)

*Editable: open the .drawio.svg file in draw.io.*

| URL | Bundle | Notes |
|---|---|---|
| `/`, `/home/…` | home | home, search, pricing, help |
| `/user/…` | user | sign-in, sign-up, settings, subscribe; shell adds Firebase and Google Maps |
| `/community/…` | community | circles, members; shell adds Google Maps |
| `/classroom/…` | classroom | a teacher's JIG codes and their results, and KidZone classes |
| `/kids/…` | kids | KidZone: student sign-in, home and studio, family links (`/kids/family`), and play codes |
| `/admin/…` | admin | curation, images, AI images, categories, locale, search settings, visibility, limits, users, schools, export |
| `/asset/edit/…` | `asset/edit` | gallery, studio and the JIG / playlist / course / resource editors; hosts module editor iframes |
| `/asset/edit/jig/{id}/ai-creator`, `/asset/edit/jig/{id}/question-bank`, `/asset/edit/jig/{id}/assess-review` | `asset/edit` | in the JIG editor: the AI Creator panel (only while the JIG has no modules, or its build is unfinished), and an Assess & Review JIG's question bank and settings |
| `/asset/edit/ai-creator[/job/{id}\|/debug]` | `asset/edit` | the AI Creator from Home and the Studio: the editor of a JIG that the first answer creates, or "Alef-Bet Wheel" (a JIG with the seven Alef-Bet Wheel activities), "Shoresh Wheel" (one with the three Shoresh Wheel activities) or "Build it myself" (an empty one); `job` is an old link that goes to the build's JIG, `debug` is a mock chat for development |
| `/asset/play/…` | `asset/play` | JIG, playlist and course players; signature check, embedding rule, link-preview metadata from the DB |
| `/module/{kind}/{edit\|play}/…` | `module/{kind}/{edit\|play}` | a JIG's module can't be framed by another site |
| `/legacy/play/{jig}[/{module}]` | `legacy/play` | old imported JIGs; CI no longer builds a bundle by this name (only `module/legacy`) |
| `/jig/{kind}/…` | (redirect) | old URLs, 301 to `/asset/{kind}/jig/…` |
| `/dev/…` | `dev/…` | no bundle is built for these |
| `/plans` | (redirect) | to `jewishinteractive.org/plans` |
| `/no-auth`, `/info`, `/epoch` | (server pages) | plain pages; `/epoch` returns the server's start time |
| `/service-worker.js`, `/manifest.json`, icons | (pass-through) | fetched from the frontend bucket's `/static` folder and cached for 60 s |
| `/static/…` | (files) | the pages server's own public folder |
| anything else | (404 page) |  |

!!! note "Every shell loads"
    **Every shell loads** the app's own `js/index.js` and Stripe.js. Every page except the students' (`/kids`, and players that show a student's JIG) also loads Hotjar, and on release Google Tag Manager, and HubSpot except on play, [module](glossary.md#module) and legacy pages.

!!! note "Server-side rules"
    **Server-side rules** live here too: the www → bare-domain redirect, sandbox Basic auth, play-link signatures and the [JIG](glossary.md#jig) embedding rule.

!!! note "Local dev"
    **Local dev** needs no pages server: the dev server answers any path with the page of the app that the path belongs to.

## Where this lives in the code

- [`backend/pages/src/server/routes.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/pages/src/server/routes.rs)
- [`backend/pages/src/templates/spa.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/pages/src/templates/spa.rs) (`SpaPage`, `spa_template`)
- [`backend/pages/templates/spa.html`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/pages/templates/spa.html)
- [`backend/pages/src/templates/passthrough.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/pages/src/templates/passthrough.rs)
- [`backend/pages/src/server.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/pages/src/server.rs)
- [`frontend/src/lib/routes.ts`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/src/lib/routes.ts)
- [`frontend/src/contract/wire/routes.ts`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/src/contract/wire/routes.ts) (every URL of the site)
- [`frontend/dev/server/shell.ts`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/dev/server/shell.ts) (which bundle a URL gets on the dev server)

*Checked against the code on 2026-12-25.*
