# New page or module

What to add for a new page, a new bundle or a new module kind. For a new component, see [Components and styles](components.md). The quickest route is to follow a small one that exists: the JIG codes page (`frontend/src/pages/classroom/jig-codes`) for a page, Poster (`frontend/src/module/kinds/poster`) for a module.
{ .lead }

## A page in an existing bundle

Most new pages belong to a bundle that is there already, such as `home` or `classroom`.

1. **Route.** Add the page to `Route` in `frontend/src/contract/wire/routes.ts`, then write and read its address in `frontend/src/lib/routes.ts` (`routeToString` and `routeFromUrl`). Test both directions in `frontend/src/lib/routes.test.ts`. The routes in `fixtures/routes.json` are frozen; do not add to that file.
2. **View.** Make a directory `frontend/src/pages/<bundle>/<page>/` with three files:

    | File | What it holds |
    |---|---|
    | `state.ts` | `create<Page>State`: what the page knows |
    | `actions.ts` | what it does: API calls, saving, moving to another page |
    | `<page>.tsx` | the component that draws it, with `<page>.module.css` beside it |

    A small page can keep its actions in `state.ts`.
3. **Router.** Show it for its route in `frontend/src/pages/<bundle>/router.tsx`.
4. **Test.** Write `<page>.test.tsx` beside it. See [Tests](layout.md#tests).
5. **Look at it:** `task frontend:dev APP=<bundle>`, then open its address on <http://localhost:4104/>.

The pages server sends every address under `/home`, `/user`, `/classroom` and so on to the right bundle, so nothing changes there.

Build the screen from [existing components](components.md) and call the API through the [typed client](contract.md#the-typed-client).

## A new bundle

You need one only for a new area of the site, with addresses of its own.

1. **Entry:** `frontend/src/entries/<name>/index.tsx`. It imports one start function and calls it; copy `frontend/src/entries/classroom/index.tsx`. The start function is in the page's `router.tsx`: it loads the icon styles, waits for `init()`, and renders the router inside `<CrashBoundary>`.
2. **Name:** add it to `BUNDLE_PATTERN` in `frontend/build-utils/bundles.mjs`.
3. **Pages server:** add a `SpaPage` variant and a handler in `backend/pages/src/templates/spa.rs`, and the routes in `backend/pages/src/server/routes.rs`.
4. **CI:** add it to the matrix of page bundles in `.github/workflows/frontend.yml`. A unit test (`frontend/build-utils/consumers.test.ts`) fails while an entry is missing there.
5. Add its pages as above.

## A new module kind

A module kind is a body type in Rust, and an editor and a player bundle. `<kind>` is the name in addresses, such as `card-quiz`. The routes and the pages server take any kind.

**The data** (`shared/rust`)

1. Add the kind at the end of `ModuleKind` in `shared/rust/src/domain/module.rs`. Its number is stored in the database, so never reorder.
2. Add its `ModuleData` in `shared/rust/src/domain/module/body/<kind>.rs`, and a variant to `Body` and the functions on it in `shared/rust/src/domain/module/body.rs`.
3. Register the types with the contract generator, in `shared/rust/tests/contract/types.rs` and `names.rs`, and add the kind to `KINDS` and `kinds` in `module_body.rs`. [API contract](contract.md) explains each file.
4. Run `task contract:generate` and `task frontend:client-meta`, and commit what they write.

**The frontend.** Run `npx tsc -p tsconfig.json` in `frontend/` now. It lists most of the places that must know the new kind, because their tables have a row for every kind. They are:

5. `frontend/src/contract/adapters.ts`: a constructor for the body (`memoryBody` and its neighbors) and its row in `BodyByKind`.
6. `frontend/src/lib/module-kind.ts` (its name in addresses, and whether it has scores), `frontend/src/contract/wire/routes.ts`, and `frontend/src/lib/module-body/` (default content, modes, steps, when it is complete).
7. `frontend/src/ui/module-kind/module-kind.ts`: the names people see.
8. `frontend/src/module/kinds/<kind>/`:
    - `body.ts`: the kind's body types and functions under short names
    - `edit/`: the strategy object the editor shell takes, the sidebar, the main area, and `debug.ts` with sample data
    - `play/`: the same for the player shell, and `debug.ts`. Kinds that are not card games mostly have a `raw-data.ts` too, which reads the data that an editor's preview sends

    Most kinds build on `frontend/src/module/groups/cards` or `groups/design`. See [Module framework](../architecture/code/module-framework.md).
9. `frontend/src/entries/module/<kind>/edit/index.tsx` and `play/index.tsx`.
10. `frontend/src/pages/asset/edit/edit/jig/module-selection/state.ts`: `MODULE_KINDS` puts it in the module picker. Until it is ready for the live site, let it start [hidden](../backend/visibility.md) there, and add it to [Production readiness](../operations/production-readiness.md#switched-off-on-the-live-site) too.
11. If students get scores for it: `frontend/src/lib/jig-codes.ts`, `frontend/src/pages/asset/play/jig/session.ts` and `frontend/src/pages/classroom/code-sessions/results.ts`. When the API can't tell the most points from the saved content (`max_score` in `backend/api/src/db/jig.rs`), the player sends `SetMaxPoints`, as the wheels, Dig Site and Say It do. If students can make it: [Modules that students make](../architecture/code/module-development.md#modules-that-students-make).

**Tests and CI**

12. Add `frontend/dev/modules/samples/<kind>.json`, a list with at least one saved content. It puts the kind on the [developer page](layout.md#every-module-by-hand).
13. Add a sample of the saved body to `frontend/src/contract/corpus/stored/`, and [update the files made from it](contract.md#saved-modules-the-corpus).
14. Add the kind to the module matrix in `.github/workflows/frontend.yml`.
15. Upload its pictures to the media bucket; the list is in [Module framework](../architecture/code/module-framework.md#media-a-new-module-needs-on-the-cdn).

Then `task check`, `task test`, and open the kind with `task modules:dev`.

!!! warning "Release order"
    The API must know the kind before a frontend saves it. Merge the Rust change first. Add the kind to `HIDEABLE_MODULES` (`shared/rust/src/domain/visibility.rs`), so that admins can [hide it](../backend/visibility.md); to start hidden on the live site, it also needs a default there and in `frontend/src/lib/visibility.ts`.

*Checked against the code on 2026-12-25.*
