# Risk map

The frontend has unit tests, which CI requires before a release to `master`. The backend has a solid integration suite that CI no longer runs. The rows below rank the riskiest spots and say what, if anything, would catch a mistake there. Before a large refactor, turn the backend tests back on in CI.

Related: [Build and deploy](build-and-deploy.md) · [Code dependencies](../code/crate-dependencies.md) · [API contract map](../product/api-contract-map.md)

| Risk | Area | What can go wrong | What catches it |
|---|---|---|---|
| Medium | [Frontend apps and modules](../code/module-development.md) | 38 bundles; a change to `lib`, `ui` or the module shell reaches many of them | Unit tests, in about 600 files (`task test`). CI runs them only for pull requests into `master`; nothing tests the pages in a real browser |
| High | [Saved module data](../code/module-framework.md) | Body is stored as JSON in `jig_data_module.contents`; renaming a field or variant breaks saved JIGs | Nothing automatic; needs a data migration |
| High | [Students' JIGs](../../backend/auth.md#jigs-students-make) | They share the `jig` table with everyone else's. A new route or query that doesn't refuse gated JIGs shows children's work to anyone with the id | `tests/integration/student_jig.rs`, for the routes it lists, and `creation.rs` for family links; CI doesn't run it |
| High | [Database triggers](../code/database-model.md) | `live_up_to_date`, `updated_at` bumps, counts and admin rows live in plpgsql, invisible from Rust | Backend integration tests (run by hand) |
| High | [Shipping order](build-and-deploy.md) | Frontend bundles, API and pages deploy from separate workflows, and the API migrates the shared database as soon as it starts | Nothing; coordinate merges to sandbox and master |
| Medium | [Backend API](../product/api-contract-map.md) | About 240 integration tests and 199 snapshots in `backend/api/tests` | Only when run by hand: the CI test job is commented out |
| Medium | [Plan limits](../product/billing-and-plans.md) | Only the JIG limit and the plan for KidZone are enforced by the API. Playlist, resource, course, premium and daily-play limits are frontend checks (`frontend/src/lib/paywall.ts`, `localStorage`) | Nothing server-side |
| Medium | sqlx query cache | The `.sqlx/` folders (792 files in api, 12 in pages) must be regenerated with `cargo sqlx prepare` after any query or schema change | PR check and Docker build fail |
| Medium | [Draft / live publish](../how-it-runs/draft-and-live.md) | Live row ids change on every publish; the completeness check is commented out | Integration tests (by hand) |
| Medium | [Toolchain](../code/crate-dependencies.md) | `rust-toolchain.toml` asks for nightly with no date, so every CI run may get a different compiler | Builds fail on their own; pin a date |
| Medium | [Naming history](../code/database-model.md) | course → playlist and `pro_dev` → course renames in 2023; old names linger in migrations and comments | Careful reading |
| Medium | [Legacy JIGs](../product/route-map.md) | The legacy player, legacy.jigzi.org and `module/legacy` still ship; `/legacy/play` points at a bundle that is not built | Manual testing |
| Low | [Stale docs](../product/api-contract-map.md) | Doc comments name `ManageJig` / `ManageResource` scopes that don't exist | Read the code, not the docs |
| Low | [`ModuleKind` numbers](../code/module-framework.md) | Stored as numbers in the database; slot 8 belonged to an old kind (VisualQuiz) and is now Word Puzzles | Code review |
| Low | [Dead code](../code/crate-dependencies.md) | `build-utils/image-upload` doesn't build | Safe to delete after a quick check |

## Where this lives in the code

- [`.github/workflows/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/.github/workflows)
- [`backend/api/tests/integration/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/backend/api/tests/integration)
- [`backend/api/.sqlx/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/backend/api/.sqlx)
- [`backend/pages/.sqlx/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/backend/pages/.sqlx)
- [`rust-toolchain.toml`](https://github.com/ji-devs/ji-cloud/blob/sandbox/rust-toolchain.toml)
- [`frontend/src/lib/paywall.ts`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/src/lib/paywall.ts)
- [`frontend/src/pages/asset/play/jig/restrictions.ts`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/src/pages/asset/play/jig/restrictions.ts)
- [`shared/rust/src/domain/module.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/shared/rust/src/domain/module.rs) (`ModuleKind`)

*Checked against the code on 2026-12-25.*
