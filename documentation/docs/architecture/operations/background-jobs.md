---
hide:
  - toc
---

# Background jobs

Several things happen outside any user request: Cloud Scheduler calls sync search and translations, Node functions render thumbnails and purge the CDN, and database triggers update flags on every write. They break quietly in a refactor because nothing in the normal request path calls them.

Related: [Search](../how-it-runs/search.md) · [Media and uploads](../how-it-runs/media-and-uploads.md) · [Billing and plans](../product/billing-and-plans.md) · [Build and deploy](build-and-deploy.md) · [Auth](../how-it-runs/auth.md)

[![Background jobs](../../assets/diagrams/background-jobs.drawio.svg)](../../assets/diagrams/background-jobs.drawio.svg)

*Editable: open the .drawio.svg file in draw.io.*

!!! note "Source"
    This flow is described in the old setup notes; nothing in this repository runs it.

!!! note "Uploads are processed inline"
    the API resizes images and writes them to GCS through its S3 client. The media-watch service still has Dockerfile targets and deploy tasks, but its source isn't in the repo and its workflow is disabled.

## Where this lives in the code

- [`backend/api/src/http/endpoints/scheduler.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/http/endpoints/scheduler.rs)
- [`backend/api/src/algolia.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/algolia.rs) (`spawn_cron_jobs`, `migrate`)
- [`backend/api/src/translate.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/translate.rs)
- [`backend/api/src/service/upload/cleaner.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/service/upload/cleaner.rs)
- [`backend/ji_core/src/config.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/ji_core/src/config.rs) (`UPLOAD_EXPIRY_TIME`)
- [`backend/screenshot/index.js`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/screenshot/index.js)
- [`frontend/apps/crates/utils/src/screenshot.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/apps/crates/utils/src/screenshot.rs)
- [`backend/fastly-purge/index.js`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/fastly-purge/index.js)
- [`Makefile.toml`](https://github.com/ji-devs/ji-cloud/blob/sandbox/Makefile.toml) (function triggers)
- [`backend/api/src/http/endpoints/billing.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/http/endpoints/billing.rs) (`webhook`)
- [`backend/api/src/trending.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/trending.rs)
- [`backend/api/src/main.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/main.rs)
- [`backend/api/Dockerfile`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/Dockerfile) (the leftover media-watch targets)

*Checked against the code at commit 3f232e6 (2026-12-17).*
