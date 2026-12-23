# CI/CD

GitHub Actions deploys on pushes to **`master`** (release) and **`sandbox`** (sandbox), for the paths each workflow watches. The workflows are in `.github/workflows`.
{ .lead }

## What deploys what

| Workflow | Deploys | How |
|---|---|---|
| `frontend.yml` | every app, every module's `edit` and `play`, their element bundles, and `frontend/apps/static` | `cargo make {release\|sandbox} <app>`, then `gsutil` to the frontend bucket |
| `backend-api.yml` | the API, to Cloud Run | `cargo make {release\|sandbox}-api` |
| `backend-pages.yml` | the pages server, to Cloud Run | `cargo make {release\|sandbox}-pages` |
| `backend-fastly-purge.yml` | the CDN purge Cloud Functions | `cargo make {release\|sandbox}-fastly-purge` |
| `backend-screenshot.yml` | the screenshot Cloud Functions | `cargo make {release\|sandbox}-screenshot` |
| `documentation.yml` | this book and the `shared` crate docs, to [GitHub Pages](https://ji-devs.github.io/ji-cloud/book/) (on pushes to `sandbox` only) | `zensical build --strict` and `cargo doc`, then `actions/deploy-pages` |

You can also run the `{release|sandbox}-*` tasks in the root `Makefile.toml` by hand, with the Google Cloud SDK and Docker `buildx` installed and logged in. The project IDs are hard-coded in `Makefile.toml` and the Dockerfiles.

The frontend, API and pages workflows deploy one run at a time per branch, so an older deploy can't overwrite a newer one. If several merges land during a deploy, only the newest waits its turn. The runs it replaces show as **cancelled**, and their changes go out with it.

## Pull request checks

`pr.yml` finds out what the pull request changes and runs only the checks for those parts:

- `frontend-pr.yml`, `backend-api-pr.yml` and `backend-pages-pr.yml` run format checks and `cargo check`. The two backend ones also run on pushes to `master` and `sandbox`.
- The docs check builds the book, so a broken link fails it.

The last job, **`CI`**, always runs, and passes if none of those checks failed. It's the one to require in branch protection, because a check that a path filter skips never reports and would block the pull request. When a part starts depending on files in a new place, update its filter in `pr.yml`.

!!! note "No tests run in CI"
    They're commented out in `frontend.yml`, `frontend-pr.yml` and `backend-api-pr.yml`, and `backend-pages-pr.yml` has none.

## Disabled workflows

`storybook.yml.disabled` used to publish Storybook to Firebase Hosting. It was switched off in commit `50440517a` (2026-04-01).

## GitHub secrets

| Secret | Used for |
|---|---|
| `GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON_KEY`, `..._SANDBOX` | the CI service account's key for each project |
| `MIXPANEL_PROJECT_TOKEN_RELEASE`, `..._SANDBOX` | baked into the frontend build |
| `FONTAWESOME_NPM_AUTH_TOKEN` | installing `frontend/elements` |
| `FIREBASE_TOKEN` | nothing at the moment; it used to deploy the docs to Firebase, and is now rejected (`401`) |

!!! note "If the docs move back to Firebase"
    `FIREBASE_TOKEN` would need replacing, and these `firebase login:ci` tokens are deprecated. The durable option is to give the CI service accounts the **Firebase Viewer** and **Firebase Hosting Admin** roles and deploy with their keys.

## The CI service account

!!! note "Unverified"
    From the original setup guide; check in the Google Cloud console.

The CI account (for example `github-actions`) needs Storage Admin on the buckets it deploys to, Cloud Run Admin, Cloud Functions Admin, Artifact Registry write access, and `Service Account User` on the runtime service accounts. The first deploy of a new Cloud Function needs "Allow unauthenticated invocations" accepted by hand.
