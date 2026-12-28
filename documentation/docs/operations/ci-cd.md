# CI/CD

GitHub Actions deploys on pushes to **`master`** (release) and **`sandbox`** (sandbox), for the paths each workflow watches. The workflows are in `.github/workflows`.
{ .lead }

## What deploys what

| Workflow | Deploys | How |
|---|---|---|
| `frontend.yml` | every page bundle, every module's `edit` and `play`, and `static/` | `task frontend:build ENV={release\|sandbox} APP=<app>` (or `task frontend:static`), then `gsutil` to the frontend bucket |
| `backend-api.yml` | the API, to Cloud Run | `task deploy:{release\|sandbox}-api` |
| `backend-pages.yml` | the pages server, to Cloud Run | `task deploy:{release\|sandbox}-pages` |
| `backend-mcp.yml` | the [MCP server](../architecture/how-it-runs/mcp.md), to Cloud Run, and asks it whether it works | `task deploy:{release\|sandbox}-mcp`, `task mcp:smoke` |
| `backend-fastly-purge.yml` | the CDN purge Cloud Functions | `task deploy:{release\|sandbox}-fastly-purge` |
| `backend-screenshot.yml` | the screenshot Cloud Functions | `task deploy:{release\|sandbox}-screenshot` |
| `backend-html-packages.yml` | the two Cloud Functions of [Custom Activities](../architecture/how-it-runs/html-packages.md) (sandbox only, after `setup.sh` has run) | `task deploy:{release\|sandbox}-html-packages` |
| `documentation.yml` | this book and the `shared` crate docs, to [GitHub Pages](https://ji-devs.github.io/ji-cloud/book/) (on pushes to `sandbox` only) | `task docs:build` and `cargo doc`, then `actions/deploy-pages` |

The frontend, API, pages and MCP workflows deploy one run at a time per branch, so an older deploy can't overwrite a newer one. If several merges land during a deploy, only the newest waits its turn. The runs it replaces show as **cancelled**, and their changes go out with it.

`frontend.yml` only builds and uploads. The checks have to pass on the pull request.

Before merging `sandbox` into `master`, work through [Production readiness](production-readiness.md).

## During a deploy

The workflows of one merge start together and finish in any order, and `frontend.yml` uploads every app in a job of its own. So for some minutes new and old parts meet: a new page with an old API, or a new JIG player with an old module player. Each has to work with the other's old version.

What happens to the old files in the frontend bucket:

| Files | Upload | Old files |
|---|---|---|
| Pages (`home`, `asset/edit`, ...): `{app}/js` | copied (`gsutil cp -Z`) | stay, and add up over time |
| Modules: `module/{kind}/{edit,play}/js` | copied (`gsutil cp -Z`) | stay, and add up over time |
| `static/` | mirrored (`gsutil rsync -d`) | deleted |

The entry of an app, `{app}/js/index.js`, always has the same name. Its stylesheet and lazy files have a hash in theirs, so an open page asks for the files of its own version:

- **Pages and modules** that are open keep working, because their old files stay.
- A page opened in the middle of an upload can get the new entry before its other files. Reloading it repairs that.

If a page or a module stays old after a deploy, Fastly was probably not told to [drop the old file](fastly.md#purging). `bash build-utils/release/check-frontend.sh release <time of the deploy>` (or `sandbox`) lists such files, and running the workflow "Frontend" again repairs them.

## Going back after a bad deploy

Revert the pull request on GitHub, and merge the revert into the same branch. The workflows then build and deploy the old version again; nothing old is kept ready to switch back to.

- **Migrations** are not undone, and the API refuses to start when a migration that ran on its database is missing from the code. If the pull request added one, keep that file in the revert and undo its effect with a new migration.
- **ClassMate:** an API from before it can't read the right of the teachers who have early access, so they couldn't sign in. Before going back that far, save the list (`select user_id from user_scope where scope = 11`), and then delete those rows.
- **The move to the new frontend** (December 2026) can be reverted the same way. Release [v1.1.0](https://github.com/ji-devs/ji-cloud/releases/tag/v1.1.0) marks the old version. The change is too large for the Revert button on GitHub, so make the revert with `git revert -m 1 <merge commit>` on a new branch. The old page shell works with the new bundles. The new shell with the old bundles gives blank pages, so expect those until the frontend and the pages deploys are both through. Saved JIGs are safe: both frontends read and write the same data.

## Deploying by hand

Normally you don't. If you have to, the `deploy:{release|sandbox}-{api|pages|mcp|fastly-purge|screenshot}` tasks ([`taskfiles/deploy.yml`](https://github.com/ji-devs/ji-cloud/blob/sandbox/taskfiles/deploy.yml)) are the ones CI runs. They need the Google Cloud SDK and Docker `buildx`, installed and logged in. Each refuses to run unless `JI_DEPLOY_TARGET` names its own environment, so a typo can't deploy:

```sh
JI_DEPLOY_TARGET=sandbox task deploy:sandbox-api
```

Type it with the command. While the root `.env` mentions `JI_DEPLOY_TARGET` at all, even in a comment, every deploy task refuses to run, because Task loads that file for every task.

There is no such task for the frontend; run the `Frontend` workflow on GitHub instead, on `sandbox` or `master`. On any other branch, it uploads that branch to the sandbox site. The project IDs are hard-coded in `taskfiles/config.yml` and the Dockerfiles.

## Pull request checks

`pr.yml` finds out what the pull request changes and runs only the checks for those parts:

- `frontend-pr.yml` checks the types and the source rules (`task frontend:check`) and the task setup (`task tasks:check`).
- **Unit tests** (`task test`) run for every pull request into `master`, whatever it changes, and for none into `sandbox`: a release has to pass them, trying something on sandbox does not wait for them. Run them yourself whenever you like, see [Tests](../frontend/layout.md#tests).
- `contract-pr.yml` checks that the generated [API contract](../frontend/contract.md) matches the Rust types (`task contract:check`).
- `backend-api-pr.yml` and `backend-pages-pr.yml` run format checks and `cargo check`. They also run on pushes to `master` and `sandbox`.
- The MCP server's check runs `task mcp:check` and `task mcp:test`, also when only the frontend's code changed, because the server uses it.
- The docs check builds the book and the TypeScript reference, so a broken link in either fails it.

The last job, **`CI`**, always runs, and passes if none of those checks failed. The ruleset of `sandbox` and `master` on GitHub requires it. Because the unit tests are part of it for `master` only, both branches can share the one rule. Require no other job there: a check that is skipped never reports and would block the pull request. When a part starts depending on files in a new place, update its filter in `pr.yml`.

### The player on an iPad

`ipad-check.yml` plays a JIG of sandbox in Safari on Apple's iPad Simulator, on one of GitHub's Macs, and checks on a photograph of the screen that the player's progress bar shows at every activity. It's for debugging: it takes 5 to 15 minutes, runs only when somebody starts it, and never holds up a merge.

- **To start it**, choose **iPad check** on GitHub's Actions page, then a branch, and if you like the id of another published JIG on sandbox. It uses the player of that branch, so nothing has to be deployed first. The pictures stay under **Artifacts** for 14 days.
- **It covers** iPadOS 26 and 18. The Safari driver of iPadOS 27 didn't find the simulator yet (December 2026).
- **It can't tell** whether a tap works: the simulator ignores the driver's taps, so the script presses the buttons itself. It also doesn't go through the pages server, so it sees nothing of [signed play links](../backend/auth.md#signed-play-links).
- **If it's red**, look at the log first. `MISSING at ...` means that the bar isn't there. `NOT READY` says nothing about the bar: run the job again. That happens a lot on iPadOS 18, which often puts Safari's windows to choose from over the page. The check also needs its JIG, whose id is in the workflow, to stay published on sandbox.

!!! note "What CI does not test"
    The Rust tests are commented out in `backend-api-pr.yml`, and `backend-pages-pr.yml` has none: run the API's by hand (`task api:test`). The pages server has no tests of its own yet; `task pages:test` only compiles it. Nothing tests the pages in a real browser, except [the player on an iPad](#the-player-on-an-ipad) when somebody starts that.

## GitHub secrets

| Secret | Used for |
|---|---|
| `GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON_KEY`, `..._SANDBOX` | the CI service account's key for each project |
| `MIXPANEL_PROJECT_TOKEN_RELEASE`, `..._SANDBOX` | baked into the frontend build |
| `FIREBASE_TOKEN` | nothing at the moment; it used to deploy the docs to Firebase, and is now rejected (`401`) |

!!! note "If the docs move back to Firebase"
    `FIREBASE_TOKEN` would need replacing, and these `firebase login:ci` tokens are deprecated. The durable option is to give the CI service accounts the **Firebase Viewer** and **Firebase Hosting Admin** roles and deploy with their keys.

## The CI service account

!!! note "Unverified"
    From the original setup guide; check in the Google Cloud console.

The CI account (for example `github-actions`) needs Storage Admin on the buckets it deploys to, Cloud Run Admin, Cloud Functions Admin, Artifact Registry write access, and `Service Account User` on the runtime service accounts. The first deploy of a new Cloud Function needs "Allow unauthenticated invocations" accepted by hand.

*Checked against the code on 2026-12-25.*
