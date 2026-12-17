# Create a new frontend app

The quickest route is to copy a small existing app (e.g. `kids` or `classroom`) and follow its traces. An app needs:

1. **Crate**: `frontend/apps/crates/entry/<name>`, added to `members` in `frontend/apps/Cargo.toml`.
2. **App name**: add `<name>` to `frontend/available-app.mjs`. The local dev tasks reject names that aren't there.
3. **Elements bundle**: `frontend/elements/src/_bundles/<name>/imports.ts`, importing the elements the app uses.
4. **Routes**: add the app's routes to `Route` in `frontend/apps/crates/utils/src/routes.rs` (`Route::from_url` for parsing, and `impl From<&Route> for String` for building URLs).
5. **Pages server**: so the deployed site serves the app, add a `SpaPage` variant and handler in `backend/pages/src/templates/spa.rs`, and its routes in `backend/pages/src/server/routes.rs`.
6. **CI**: in `.github/workflows/frontend.yml`, add the app to the `build-app` and entry-elements `matrix.app` lists and its crate to `paths`. Add it to `paths` in `frontend-pr.yml` too.

A scratch app that only runs locally needs steps 1–3. See `dev/scratch/001`.

## New module kind

A module is two apps, `module/<kind>/edit` and `module/<kind>/play`. This list isn't exhaustive, so follow an existing kind through the code. Besides the steps above for both of them (the module routes and pages handlers are already generic), add the kind to `ModuleKind` and the module body types in `shared/rust/src/domain/module.rs` and `shared/rust/src/domain/module/body/`, and to the module `matrix.app` lists in `frontend.yml`.
