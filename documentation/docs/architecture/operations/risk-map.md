# Risk map

Safety nets are thin. The backend has a solid integration suite that CI no longer runs, and the frontend has almost no tests. The rows below rank the riskiest spots and say what, if anything, would catch a mistake there. Before a large refactor, turn the backend tests back on in CI and fix the pages deploy trigger.

Related: [Build and deploy](build-and-deploy.md) · [Crate dependencies](../code/crate-dependencies.md) · [API contract map](../product/api-contract-map.md)

| Risk | Area | What can go wrong | What catches it |
|---|---|---|---|
| High | [Frontend apps and modules](../code/module-development.md) | 34 shipped WASM apps with 16 Rust unit tests, 1 elements test and 2 Playwright specs; CI runs only `cargo check + fmt` | Manual testing on sandbox |
| High | [Saved module data](../code/module-framework.md) | Body is stored as JSON in `jig_data_module.contents`; renaming a field or variant breaks saved JIGs | Nothing automatic; needs a data migration |
| High | [Database triggers](../code/database-model.md) | `live_up_to_date`, `updated_at` bumps, counts and admin rows live in plpgsql, invisible from Rust | Backend integration tests (run by hand) |
| High | [Shipping order](build-and-deploy.md) | Frontend bundles, API and pages deploy from separate workflows, and the API migrates the shared database as soon as it starts | Nothing; coordinate merges to sandbox and master |
| High | [Pages deploy trigger](build-and-deploy.md) | `backend-pages.yml` watches `backend/_core/rust/**`, which no longer exists: a `ji_core`-only change (such as URL signing) redeploys the API but not pages | Nothing; fix the path or run the workflow by hand |
| Medium | [Backend API](../product/api-contract-map.md) | 159 integration tests and 123 snapshots in `backend/api/tests` | Only when run by hand: the CI test job is commented out |
| Medium | [Plan limits](../product/billing-and-plans.md) | Only the JIG limit is enforced by the API. Playlist, resource, course, premium and daily-play limits are frontend checks (`utils/paywall`, `localStorage`) | Nothing server-side |
| Medium | sqlx query cache | The `.sqlx/` folders (592 files in api, 12 in pages) must be regenerated with `cargo sqlx prepare` after any query or schema change | PR check and Docker build fail |
| Medium | [Draft `/` live publish](../how-it-runs/draft-and-live.md) | Live row ids change on every publish; the completeness check is commented out | Integration tests (by hand) |
| Medium | [Toolchain](../code/crate-dependencies.md) | `rust-toolchain.toml` asks for nightly with no date, so every CI run may get a different compiler | Builds fail on their own; pin a date |
| Medium | Test account in the repo | The Playwright specs sign in to production jigzi.org with an email and password committed in `frontend/playwright/tests` | Rotate it and move it to secrets |
| Medium | [Naming history](../code/database-model.md) | course → playlist and `pro_dev` → course renames in 2023; old names linger in migrations and comments | Careful reading |
| Medium | [Legacy JIGs](../product/route-map.md) | The legacy player, legacy.jigzi.org and `module/legacy` still ship; `/legacy/play` points at a bundle CI no longer builds | Manual testing |
| Low | [Stale docs](../product/api-contract-map.md) | Doc comments name `ManageJig` `/` `ManageResource` scopes that don't exist; the `mdBook` auth pages describe Firebase + JWT; the README links a `/spec` route the API doesn't serve | Read the code, not the docs |
| Low | [`ModuleKind` numbers](../code/module-framework.md) | Stored as numbers in the database; slot 8 is retired, and Tracing (6) has no app and no Body variant | Code review |
| Low | [Dead code](../code/crate-dependencies.md) | renderer, `dev/showcase`, templates-builder, image-upload, `backend/core`, media-watch Dockerfile targets and deploy tasks, empty `sqlx-data.json` files, an unused @fluent dependency, SENTRY and BING env vars, the commented-out `DEV_AUTH` block; Storybook, docs and media workflows are disabled | Safe to delete after a quick check |

## Where this lives in the code

- [`.github/workflows/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/.github/workflows)
- [`backend/api/tests/integration/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/backend/api/tests/integration)
- [`backend/api/.sqlx/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/backend/api/.sqlx)
- [`backend/pages/.sqlx/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/backend/pages/.sqlx)
- [`rust-toolchain.toml`](https://github.com/ji-devs/ji-cloud/blob/sandbox/rust-toolchain.toml)
- [`frontend/apps/crates/utils/src/paywall/checks.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/apps/crates/utils/src/paywall/checks.rs)
- [`frontend/apps/crates/entry/asset/play/src/jig/restrictions.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/apps/crates/entry/asset/play/src/jig/restrictions.rs)
- [`shared/rust/src/domain/module.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/shared/rust/src/domain/module.rs) (`ModuleKind`)

*Checked against the code at commit 3f232e6 (2026-12-17).*
