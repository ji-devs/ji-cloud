# New app or module

What to add when you create a new frontend app or module kind. The quickest route is to copy a small existing app, such as `kids` or `classroom`, and follow where its name appears.
{ .lead }

## A new app

1. **Crate:** create `frontend/apps/crates/entry/<name>` and add it to `members` in `frontend/apps/Cargo.toml`.
2. **App name:** add `<name>` to `frontend/available-app.mjs`. The local dev tasks reject names that aren't listed.
3. **Elements bundle:** create `frontend/elements/src/_bundles/<name>/imports.ts`, importing the elements the app uses.
4. **Routes:** add the app's routes to `Route` in `frontend/apps/crates/utils/src/routes.rs`: parsing in `Route::from_url`, and URL building in `impl From<&Route> for String`.
5. **Pages server:** so the deployed site serves it, add a `SpaPage` variant and handler in `backend/pages/src/templates/spa.rs`, and the routes in `backend/pages/src/server/routes.rs`.
6. **CI:** in `.github/workflows/frontend.yml`, add the app to the `build-app` and entry-elements `matrix.app` lists, and its crate to `paths`. Add the crate to `paths` in `frontend-pr.yml` too.

!!! tip "Local-only experiments"
    A scratch app that never gets deployed only needs steps 1–3. See `dev/scratch/001`.

## A new module kind

A module is two apps, `module/<kind>/edit` and `module/<kind>/play`. Do steps 1–3 for both; the routes and pages handlers for modules are already generic. Then:

- add the kind to `ModuleKind` in `shared/rust/src/domain/module.rs`, and its body types in `shared/rust/src/domain/module/body/`
- add it to the module `matrix.app` lists in `frontend.yml`

This list isn't exhaustive, so follow an existing module kind through the code.
