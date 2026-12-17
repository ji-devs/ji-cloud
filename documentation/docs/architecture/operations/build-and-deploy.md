---
hide:
  - toc
---

# Build and deploy

Nothing deploys from a laptop in normal work. A push to the sandbox or master branch starts GitHub Actions workflows chosen by which paths changed, and each one builds and ships its own piece to the matching Google Cloud project (the docs go to GitHub Pages).

Related: [Local, sandbox and release](environments.md) · [Background jobs](background-jobs.md) · [Risk map](risk-map.md)

[![Build and deploy](../../assets/diagrams/build-and-deploy-flow.drawio.svg)](../../assets/diagrams/build-and-deploy-flow.drawio.svg)

*Editable: open the .drawio.svg file in draw.io.*

| Workflow | Runs when these change | What it does | Where it lands |
|---|---|---|---|
| Frontend | `shared/**`, `frontend/apps/crates/**`, `frontend/elements/**`, `frontend/ts-utils/**`, `frontend/config/**`, `frontend/apps/static/**` | `cargo check` + fmt, then builds everything: 8 entry apps, 26 module apps, an elements bundle for each, static files | the frontend bucket (`{app}/js`, `{app}/elements`, `/static`); Fastly purged file by file |
| Api - Backend | `shared/**`, `backend/ji_core/**`, `backend/api/**` | `cargo make {env}-api`: Docker build, push to Artifact Registry, `gcloud run deploy` | Cloud Run ji-cloud-api[-sandbox], europe-west1; migrations run at start |
| Pages - Backend | `shared/**`, `backend/ji_core/**`, `backend/pages/**` | `cargo make {env}-pages`: Docker build, `gcloud run deploy` | Cloud Run ji-cloud-pages[-sandbox], europe-west1 |
| Screenshot | `backend/screenshot/**` | `gcloud functions deploy` × 3: queue, save, show | Cloud Functions, europe-west1 |
| FastlyPurge | `backend/fastly-purge/**` | `gcloud functions deploy`, one per bucket, fired by storage object finalize | Cloud Functions, europe-west1 |
| PR checks | pull requests touching frontend, api or pages | `cargo fmt --check` and `cargo check` only | nothing deployed, no tests run |
| Documentation | `documentation/**`, `shared/rust/**` (sandbox only) | `zensical build --strict` and `cargo doc` | GitHub Pages: this book and the `shared` crate docs |
| Disabled | storybook (`.yml.disabled`) | used to publish Storybook to Firebase Hosting | nothing |

!!! warning "One push, three deploys"
    a change under `shared/` starts Frontend, Api and Pages together (and Documentation, for `shared/rust`), and they finish in any order. Old WASM bundles can meet a new API for a few minutes, and the other way round.

!!! note "By hand"
    first-time Cloud Run and function deploys, bucket CORS (`frontend/build-utils`), Fastly services and the media sync VM are set up manually, as this book's Operations pages describe.

!!! note "Source"
    From the old setup notes.

!!! warning "Toolchain"
    every job installs the latest nightly Rust and cargo-make; nothing is pinned.

## Where this lives in the code

- [`.github/workflows/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/.github/workflows)
- [`Makefile.toml`](https://github.com/ji-devs/ji-cloud/blob/sandbox/Makefile.toml)
- [`backend/api/Dockerfile`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/Dockerfile)
- [`backend/pages/Dockerfile`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/pages/Dockerfile)
- [`frontend/apps/Makefile.toml`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/apps/Makefile.toml)
- [`firebase.json`](https://github.com/ji-devs/ji-cloud/blob/sandbox/firebase.json)

*Checked against the code at commit 3f232e6 (2026-12-17), and updated for later changes up to commit dcf516d.*
