# Google Cloud

There are two projects: **`ji-cloud`** (release) and **`ji-cloud-developer-sandbox`** (sandbox). Most things exist once per environment: Cloud Run services get a `-sandbox` suffix, Cloud Functions a `Release`/`Sandbox` suffix, and buckets a `ji-cloud-sandbox-` prefix. The media and legacy buckets exist only once, shared by both; the media bucket and `purgeMedia` are in the release project.

## What runs where

| What | Service | Source |
|---|---|---|
| API | Cloud Run `ji-cloud-api` | `backend/api` |
| Pages (HTML) server | Cloud Run `ji-cloud-pages` | `backend/pages` |
| CDN purge on file change | Cloud Functions `purgeFrontend*`, `purgeUploads*`, `purgeMedia` | `backend/fastly-purge` |
| Module screenshots | Cloud Functions `queueScreenshot*`, `saveScreenshot*`, `showScreenshot*`, a Cloud Tasks queue named `screenshot`, and Firestore | `backend/screenshot` |
| Database | Cloud SQL (Postgres), see [Database](../database/database.md) | `backend/api/migrations` |
| Static files | Cloud Storage buckets behind [Fastly](../fastly/fastly.md) | |
| Secrets | Secret Manager, see [.env](../config/dot_env.md) | |

Cloud Run and Cloud Functions run in `europe-west1`. Docker images go to Artifact Registry at `us-east1-docker.pkg.dev/<project>/docker/`. Deploy commands are the `release-*` and `sandbox-*` tasks in the root `Makefile.toml`; see [CI/CD](../ci-cd/ci_cd.md).

## Buckets

Names are in `frontend/config/constants.js` and `shared/rust/src/config.rs`:

| Bucket | Served at |
|---|---|
| `ji-cloud-frontend-origin-eu-001` / `ji-cloud-sandbox-frontend-origin-eu-001` | `frontend.jigzi.org` / `frontend.sandbox.jigzi.org` |
| `ji-cloud-uploads-origin-eu-001` / `ji-cloud-sandbox-uploads-origin-eu-001` | `uploads.jigzi.org` / `uploads.sandbox.jigzi.org` |
| `ji-cloud-media-origin-eu-001` (shared) | `media.jigzi.org` |
| `ji-cloud-legacy-eu-001` (shared) | `legacy.jigzi.org` |

## Scheduled jobs

Cloud Scheduler calls these API endpoints (`backend/api/src/http/endpoints/scheduler.rs`). They only accept requests with the `Google-Cloud-Scheduler` user agent and a Google OIDC token:

- `POST /v1/scheduler/update-algolia`: sync changed rows to Algolia
- `POST /v1/scheduler/media-clean`: delete uploads that were never processed
- `POST /v1/scheduler/translate-descriptions`
- `POST /v1/scheduler/expired-emails-clean`

The schedules themselves are configured in the console, not in the repo.

## Console setup (unverified)

The following is the original setup guide. It can't be checked from the repo, so confirm in the console before relying on it.

- Each Cloud Run service has its own service account, with Cloud SQL Client, Secret Manager Secret Accessor, and Storage Admin on any bucket it writes to. The CI service account needs `Service Account User` on it.
- Buckets are public (`allUsers` as Object Viewer) and sit behind Fastly.
- Enable the Cloud SQL Admin API.
