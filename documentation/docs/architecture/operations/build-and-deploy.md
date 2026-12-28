---
hide:
  - toc
---

# Build and deploy

Nothing deploys from a laptop in normal work. A push to the sandbox or master branch starts GitHub Actions workflows chosen by which paths changed, and each one builds and ships its own piece to the matching Google Cloud project (the docs go to GitHub Pages).

What the live site needs before the next release is in [Production readiness](../../operations/production-readiness.md).

Related: [Local, sandbox and release](environments.md) · [Background jobs](background-jobs.md) · [Risk map](risk-map.md)

[![Build and deploy](../../assets/diagrams/build-and-deploy-flow.drawio.svg)](../../assets/diagrams/build-and-deploy-flow.drawio.svg)

*Editable: open the .drawio.svg file in draw.io.*

| Workflow | Runs when these change | What it does | Where it lands |
|---|---|---|---|
| Frontend | `shared/**`, and in `frontend/`: `src`, `static`, `config`, `build-utils`, the package files, `tsconfig.json`, `vite.config.ts`; also `Taskfile.yml` and the frontend's task files | builds everything: 8 page bundles, the editors and players of the modules, static files. It doesn't repeat the checks of the pull request | the frontend bucket (`{app}/js`, `/static`); Fastly purged file by file |
| Api - Backend | `shared/**`, `backend/ji_core/**`, `backend/api/**` | `task deploy:{env}-api`: Docker build, push to Artifact Registry, `gcloud run deploy` | Cloud Run ji-cloud-api[-sandbox], europe-west1; migrations run at start |
| Pages - Backend | `shared/**`, `backend/ji_core/**`, `backend/pages/**` | `task deploy:{env}-pages`: Docker build, `gcloud run deploy` | Cloud Run ji-cloud-pages[-sandbox], europe-west1 |
| MCP - Backend | `backend/mcp/**`; `config`, `src/contract`, `src/lib` and `src/module` in `frontend/`; `config.yml`, `deploy.yml` and `mcp.yml` in `taskfiles/` | `task deploy:{env}-mcp`: Docker build, `gcloud run deploy`, then a check that it answers | Cloud Run ji-cloud-mcp[-sandbox], europe-west1 |
| Screenshot | `backend/screenshot/**` | `gcloud functions deploy` × 3: queue, save, show | Cloud Functions, europe-west1 |
| FastlyPurge | `backend/fastly-purge/**` | `gcloud functions deploy`, one per bucket, fired by storage object finalize | Cloud Functions, europe-west1 |
| Custom Activities - Backend | `backend/html-packages/**` (sandbox only) | `gcloud functions deploy` × 2: the package server and the test browser | Cloud Functions, europe-west1 |
| Release | every push to master | after a minute, starts the workflows above that GitHub did not start itself: for the folder rules it looks at a limited number of files, so a big release could leave a part behind. When it is green, those have only been started: look at their own runs | whatever those deploy |
| PR checks | every pull request; each part's checks only when it changes | frontend: types and source rules; the generated API contract; api and pages: `cargo fmt --check` and `cargo check`, no tests; the MCP server's types and tests; the docs; the ports in the task files. The frontend's unit tests run only for a pull request into `master`, whatever it changes | nothing deployed |
| Documentation | `documentation/**`, `shared/rust/**`, and a frontend test that the book quotes (sandbox only) | `zensical build --strict` and `cargo doc` | GitHub Pages: this book and the `shared` crate docs |

!!! warning "One push, three deploys"
    a change under `shared/` starts Frontend, Api and Pages together (and Documentation, for `shared/rust`), and they finish in any order. Old bundles can meet a new API for a few minutes, and the other way round.

!!! note "By hand"
    first-time Cloud Run and function deploys, [bucket CORS](../../operations/cors.md), Fastly services and the media sync VM are set up manually, as this book's Operations pages describe.

!!! note "Source"
    From the old setup notes.

!!! warning "Toolchain"
    the backend jobs install the latest nightly Rust, and every job the latest Task 3.x; neither is pinned.

## Where this lives in the code

- [`.github/workflows/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/.github/workflows)
- [`Taskfile.yml`](https://github.com/ji-devs/ji-cloud/blob/sandbox/Taskfile.yml) and [`taskfiles/deploy.yml`](https://github.com/ji-devs/ji-cloud/blob/sandbox/taskfiles/deploy.yml)
- [`backend/api/Dockerfile`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/Dockerfile)
- [`backend/pages/Dockerfile`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/pages/Dockerfile)
- [`taskfiles/frontend.yml`](https://github.com/ji-devs/ji-cloud/blob/sandbox/taskfiles/frontend.yml)
- [`firebase.json`](https://github.com/ji-devs/ji-cloud/blob/sandbox/firebase.json) (redirects from the book's old addresses)

*Checked against the code on 2026-12-25.*
