# Google Cloud

Everything except the CDN runs in two Google Cloud projects: **`ji-cloud`** (release) and **`ji-cloud-developer-sandbox`** (sandbox).
{ .lead }

What production still needs is in [Production readiness](production-readiness.md).

Most things exist once per environment: Cloud Run services get a `-sandbox` suffix, Cloud Functions a `Release`/`Sandbox` suffix, and buckets a `ji-cloud-sandbox-` prefix. The media and legacy buckets exist only once, shared by both; the media bucket and `purgeMedia` are in the release project.

## What runs where

| What | Service | Source |
|---|---|---|
| API | Cloud Run `ji-cloud-api` | `backend/api` |
| Pages (HTML) server | Cloud Run `ji-cloud-pages` | `backend/pages` |
| [MCP server](../architecture/how-it-runs/mcp.md) | Cloud Run `ji-cloud-mcp`; `setup.sh` makes its account, opens it and connects its domain | `backend/mcp` |
| CDN purge on file change | Cloud Functions `purgeFrontend*`, `purgeUploads*`, `purgeMedia` | `backend/fastly-purge` |
| Module screenshots | Cloud Functions `queueScreenshot*`, `saveScreenshot*`, `showScreenshot*`, a Cloud Tasks queue named `screenshot`, and Firestore | `backend/screenshot` |
| [Custom Activities](../architecture/how-it-runs/html-packages.md) (sandbox only) | Cloud Functions `html-package` (public, serves approved packages) and `html-package-check` (the test browser, only for the API), and a Cloud Tasks queue named `html-package-check`; made by `setup.sh` | `backend/html-packages` |
| Database | Cloud SQL (Postgres), see [Database](../getting-started/database.md) | `backend/api/migrations` |
| Static files | Cloud Storage buckets behind [Fastly](fastly.md) | |
| Secrets | Secret Manager, see [.env](../getting-started/env.md) | |

Cloud Run and Cloud Functions run in `europe-west1`. Docker images go to Artifact Registry at `us-east1-docker.pkg.dev/<project>/docker/`. Deploy commands are the `deploy:release-*` and `deploy:sandbox-*` tasks in `taskfiles/deploy.yml`; see [CI/CD](ci-cd.md).

## Buckets

Names are in `taskfiles/config.yml`, `shared/rust/src/config.rs` and `frontend/build-utils/cors.mjs`:

| Bucket | Served at |
|---|---|
| `ji-cloud-frontend-origin-eu-001` / `ji-cloud-sandbox-frontend-origin-eu-001` | `frontend.jigzi.org` / `frontend.sandbox.jigzi.org` |
| `ji-cloud-uploads-origin-eu-001` / `ji-cloud-sandbox-uploads-origin-eu-001` | `uploads.jigzi.org` / `uploads.sandbox.jigzi.org` |
| `ji-cloud-media-origin-eu-001` (shared) | `media.jigzi.org` |
| `ji-cloud-legacy-eu-001` (shared) | `legacy.jigzi.org` |
| `ji-cloud-sandbox-html-packages-eu-001` | not public: approved packages are served by the `html-package` function |

## Scheduled jobs

Cloud Scheduler calls these API endpoints (`backend/api/src/http/endpoints/scheduler.rs`). They only accept requests with the `Google-Cloud-Scheduler` user agent and a Google OIDC token:

- `POST /v1/scheduler/update-algolia`: sync changed rows to Algolia
- `POST /v1/scheduler/media-clean`: delete uploads that were never processed, and students' files that no JIG uses
- `POST /v1/scheduler/translate-descriptions`: translate asset descriptions with Google Translate
- `POST /v1/scheduler/expired-emails-clean`: delete user accounts whose email-verification link expired before they verified

The schedules themselves are set in the console, not in the repo.

## Console setup

!!! note "Unverified"
    From the original setup guide. It can't be checked from the repo, so confirm it in the console before relying on it.

- Each Cloud Run service has its own service account, with Cloud SQL Client, Secret Manager Secret Accessor, and Storage Admin on any bucket it writes to. The CI service account needs `Service Account User` on it.
- Buckets are public (`allUsers` as Object Viewer) and sit behind Fastly.
- Enable the Cloud SQL Admin API.
