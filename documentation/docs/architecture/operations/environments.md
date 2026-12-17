---
hide:
  - toc
---

# Local, sandbox and release

The same code builds for three targets. The frontend picks one at compile time (cargo feature local, sandbox or release); the backend takes it as a command-line argument and loads secrets from `.env` or GCP Secret Manager. When you develop locally, the `LOCAL_*` variables in `.env` decide which services your build actually calls, usually sandbox's.

Related: [Build and deploy](build-and-deploy.md) · [Auth](../how-it-runs/auth.md) · [Signed iframe](../how-it-runs/signed-iframe.md)

|  | Local | Sandbox | Release (prod) |
|---|---|---|---|
| How it ships | your machine: `cargo make local-main / local-iframe` | push to the sandbox branch → GitHub Actions | push to master → GitHub Actions |
| Target chosen by | frontend: cargo feature local · backend: arg local (the default) | feature sandbox · arg sandbox | feature release · arg release |
| Google Cloud project | none needed | ji-cloud-developer-sandbox | ji-cloud |
| Site `/` HTML shell | rollup dev server on :4104 `/` :4105; no pages server | sandbox.jigzi.org, behind HTTP Basic auth | jigzi.org |
| Frontend bundles | `dist/` served locally; elements on :4103 | frontend.sandbox.jigzi.org | frontend.jigzi.org |
| API | `LOCAL_API_URL`, else localhost:8080 | api.sandbox.jigzi.org | api.jigzi.org |
| Uploads | `LOCAL_UPLOADS_URL`, else MinIO at localhost:9000 | uploads.sandbox.jigzi.org | uploads.jigzi.org |
| Media | `LOCAL_MEDIA_URL`, else local media server :4102 | media.jigzi.org (shared with release) | media.jigzi.org |
| Database | `DATABASE_URL`; or arg sqlproxy → Cloud SQL on :6432 | sandbox Cloud SQL | release Cloud SQL |
| Backend secrets | `.env` if `DISABLE_GOOGLE_CLOUD=true`, else sandbox's Secret Manager | GCP Secret Manager | GCP Secret Manager |
| Auth cookie | release cookie name, no domain, Secure off | sandbox cookie, sandbox.jigzi.org | release cookie, jigzi.org |
| Play-link signatures | not checked (no pages server) | checked if the secret enables it | checked if the secret enables it |
| Thumbnails | sandbox screenshot function | sandbox screenshot function | release screenshot function |

## How .env changes what a local build talks to

[![Local, sandbox and release: How .env changes what a local build talks to](../../assets/diagrams/environments-local-env.drawio.svg)](../../assets/diagrams/environments-local-env.drawio.svg)

*Editable: open the .drawio.svg file in draw.io.*

## Where this lives in the code

- [`shared/rust/src/config.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/shared/rust/src/config.rs)
- [`backend/ji_core/src/settings.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/ji_core/src/settings.rs) (`read_remote_target`, `read_sql_proxy`, `SettingsManager::new`, `db_connect_options`)
- [`.env.sample`](https://github.com/ji-devs/ji-cloud/blob/sandbox/.env.sample)
- [`frontend/apps/Makefile.toml`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/apps/Makefile.toml)
- [`frontend/apps/rollup.local.mjs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/apps/rollup.local.mjs)
- [`frontend/apps/rollup.sandbox.mjs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/apps/rollup.sandbox.mjs)
- [`frontend/apps/rollup.release.mjs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/apps/rollup.release.mjs)
- [`frontend/apps/rollup.common.mjs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/apps/rollup.common.mjs)
- [`frontend/apps/crates/utils/src/init/settings.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/apps/crates/utils/src/init/settings.rs)
- [`frontend/build-utils/dev-index.html`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/build-utils/dev-index.html)
- [`backend/api/README.md`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/README.md)
- [`build-utils/package.json`](https://github.com/ji-devs/ji-cloud/blob/sandbox/build-utils/package.json) (Cloud SQL proxy commands)

*Checked against the code at commit 3f232e6 (2026-12-17).*
