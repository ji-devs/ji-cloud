# CI/CD

GitHub Actions deploys on pushes to **`master` (release)** and **`sandbox` (sandbox)**, for the paths each workflow watches. All workflows are in `.github/workflows`.

## Active workflows

| Workflow | On push deploys | Via |
|---|---|---|
| `frontend.yml` | every app, every module's `edit` and `play`, their element bundles, and `frontend/apps/static` | `cargo make {release\|sandbox} <app>`, then `gsutil` to the frontend bucket |
| `backend-api.yml` | the API to Cloud Run | `cargo make {release\|sandbox}-api` |
| `backend-pages.yml` | the pages server to Cloud Run | `cargo make {release\|sandbox}-pages` |
| `backend-fastly-purge.yml` | the purge Cloud Functions | `cargo make {release\|sandbox}-fastly-purge` |
| `backend-screenshot.yml` | the screenshot Cloud Functions | `cargo make {release\|sandbox}-screenshot` |
| `documentation.yml` | this book (`/book/`) and the `shared` crate docs (`/crate/shared/`) to Firebase Hosting | `zensical build --strict`, `cargo doc`, then `firebase deploy` with `FIREBASE_TOKEN`. On pull requests it only builds the book, so broken links fail the check. |

The `*-pr.yml` workflows (`frontend-pr`, `backend-api-pr`, `backend-pages-pr`) run format checks and `cargo check` on pull requests (the two backend ones also on pushes to `master` and `sandbox`). No tests run in CI: they're commented out in `frontend`, `frontend-pr` and `backend-api-pr`, and `backend-pages-pr` has none.

The `{release|sandbox}-*` tasks in the root `Makefile.toml` can also be run by hand, with the Google Cloud SDK and Docker `buildx` installed and logged in. The project IDs are hard-coded in `Makefile.toml` and the Dockerfiles.

## Disabled workflows

Renamed to `*.yml.disabled`, so they don't run:

- `storybook.yml` (commit `50440517a`, 2026-04-01): published Storybook to Firebase Hosting

## GitHub secrets

- `GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON_KEY` / `GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON_KEY_SANDBOX`: the CI service account's JSON key for each project
- `MIXPANEL_PROJECT_TOKEN_RELEASE` / `MIXPANEL_PROJECT_TOKEN_SANDBOX`: baked into the frontend build
- `FONTAWESOME_NPM_AUTH_TOKEN`: for installing `frontend/elements`
- `FIREBASE_TOKEN`: a `firebase login:ci` token, used by `documentation.yml` to deploy the docs. Firebase has deprecated these tokens; the alternative is to give the CI service accounts the Firebase Viewer and Firebase Hosting Admin roles and deploy with their keys.

## CI service account (unverified)

From the original setup guide; check in the console. The CI account (e.g. `github-actions`) needs Storage Admin on the buckets it deploys to, Cloud Run Admin, Cloud Functions Admin, Artifact Registry write access, and `Service Account User` on the runtime service accounts. The first deploy of a new Cloud Function needs "Allow unauthenticated invocations" accepted by hand.
