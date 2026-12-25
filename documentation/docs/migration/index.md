# For developers of the old frontend

Until December 2026 the frontend was written in Rust, compiled to WASM and drawn with lit elements. It is now one TypeScript project that uses SolidJS. It does the same things, talks to the same API and reads the same saved data. This page says where each thing you knew lives now.
{ .lead }

## What you need now

- Node 24 and Task. No Rust, no wasm target and no Font Awesome token for frontend work.
- One install, `task frontend:install`, in one project, `frontend/`.
- [Frontend setup](../getting-started/frontend.md) has the steps. Your `.env` still works. `FONTAWESOME_NPM_AUTH_TOKEN`, `LOCAL_CDN_ELEMENTS_PORT` and `LOCAL_CDN_FRONTEND_DIR` are no longer read, so you can delete them.

## Where things live

| Old | Now |
|---|---|
| `frontend/apps/crates/entry/<app>` | `frontend/src/pages/<app>`; the few lines that start it are in `frontend/src/entries/<app>/index.tsx` |
| `frontend/apps/crates/entry/module/<kind>/{edit,play}` | `frontend/src/module/kinds/<kind>/{edit,play}`, and the same path in `frontend/src/entries` |
| `.../module/<kind>/edit/src/debug.rs` | `frontend/src/module/kinds/<kind>/edit/debug.ts` |
| `frontend/apps/crates/entry/kids/src/kidzone/studio` | `frontend/src/pages/kids/studio` |
| `frontend/apps/crates/entry/module/legacy/{edit,play}` | `frontend/src/module/legacy/{edit,play}` |
| `components/src/module/_common/{edit,play}` | `frontend/src/module/shell/{edit,play}` |
| `components/src/module/_groups/{cards,design}` | `frontend/src/module/groups/{cards,design}` |
| `components/src/{stickers,text_editor,traces,backgrounds,...}` | `frontend/src/module/systems` |
| the other `components/src/<name>` | `frontend/src/ui/<name>`, for example `frontend/src/ui/share-asset` |
| `utils/src/fetch.rs` | `frontend/src/lib/api.ts` and `frontend/src/contract/client.ts` |
| `utils/src/routes.rs` | `frontend/src/contract/wire/routes.ts` (the addresses) and `frontend/src/lib/routes.ts` |
| `utils/src/iframe.rs` | `frontend/src/contract/wire/iframe.ts` (the messages) and `frontend/src/lib/iframe.ts` |
| `utils/src/unwrap.rs` and the panic hook | `frontend/src/lib/crash.ts` |
| `utils/src/<name>.rs` | `frontend/src/lib/<name>.ts`, for example `storage`, `screenshot`, `themes`, `languages`, `paywall` |
| `frontend/elements/src/core/<name>` | `frontend/src/ui/<name>` |
| `frontend/elements/src/entry` and `src/module` | next to the page or module that uses them |
| `frontend/elements/src/_styles`, `static/head.css` | `frontend/src/ui/styles`; the colors are in `tokens.css` |
| `frontend/ts-utils` | `frontend/src/lib`, for example `stage.ts` for the resizer |
| `frontend/apps/static` | `frontend/static` |
| `frontend/config` | the same place |
| `frontend/available-app.mjs` | gone: an app is a directory of `frontend/src/entries` with an `index.tsx` |
| `rollup.*.mjs` | `frontend/vite.config.ts` and `frontend/build-utils/build-bundles.mjs` |
| the local server and media server | `frontend/dev/server` |

Names in Rust paths have underscores; the new files have hyphens. When you can't find something, search `frontend/src` for its old path: many files say in a comment which old file they stand for.

## Commands

The tasks are no longer run with `cargo make` from several directories, but with [Task](https://taskfile.dev) from the repo root. `task` lists them; [Internal tooling](../reference/tooling.md#tasks) has an overview.

| You used to | Now |
|---|---|
| run `cargo make local-main-no-media <app>` | `task frontend:dev APP=<app>` |
| run `cargo make local-main <app>` | `task frontend:dev APP=<app> MEDIA=true` |
| run `cargo make local-iframe <app>` | `task frontend:dev:iframe APP=<app>` |
| start the elements server in a second terminal | nothing: it isn't needed |
| wait for a Rust build | the page reloads a moment after you save |
| look at an element on its own | `task modules:dev` for modules; the page itself for the rest |
| run `cargo check` and `cargo fmt` on the frontend | `task frontend:check` |
| run `cargo test` on the frontend | `task test`, or `task test -- kinds/memory` for a part |
| run `cargo make dev`, `dev-proxy` or `test` in `backend/api` | `task api:dev`, `task api:dev-proxy`, `task api:test` |
| run `cargo make google-sql-proxy` in `backend/api` | `task db:proxy-sandbox` |
| run `cargo make dev-noquiet` in `backend/pages` | `task pages:dev` |
| run `cargo make dev` or `build` in `documentation` | `task docs:dev`, `task docs:build` |
| add an app to two lists and a workspace | add the entry, and one line in the workflow ([New page or module](../frontend/new-app.md)) |

`http://localhost:4104/`, port 4105 for iframes, and the `debug` pages of the modules are where they were. The ports 4103, 35729 and 35730 are gone.

## State, dom and actions

A feature still has three parts. `dom.rs` is now a component:

| Rust | TypeScript |
|---|---|
| `state.rs`: `struct State` in an `Rc` | `state.ts`: a function `create<Feature>State()` that returns an object |
| `dom.rs`: `render(state)` with `html!` | `<feature>.tsx`: a component that returns JSX |
| `actions.rs` | `actions.ts`: functions that take the state |
| `Mutable<T>`: `get`, `set`, `signal` | `createMutable` in `frontend/src/lib/mutable.ts`, with the same three names |
| `signal().map(...)`, `map_ref!` | `routedMemo(() => ...)` |
| `.future(signal.for_each(...))` | `routedEffect(compute, apply)` |
| `child_signal` | `<Show>`, or `<Switch>` with `<Match>` |
| `children_signal_vec` | `<For>` |
| `after_inserted`, `after_removed` | `routedOnSettled`, `routedOnCleanup` |
| `AsyncLoader` | `createAsyncLoader` |
| `endpoint::api_with_auth(...)` | `api.withAuth("<endpoint key>", ...)` |
| `unwrap_ji()`, `unwrap()`, `items[i]` | `unwrapJi(value)`, `unwrapSome(value)`, `index(items, i)` |
| `clone!(state => move \|\| ...)` | an ordinary closure |

Three habits to change:

- Call a signal to read it, inside JSX or a memo. A component function runs once; only the expressions that read a signal run again.
- A written signal shows its new value after the next microtask. `createMutable`'s `get()` gives it at once.
- Use the `routed...` functions, not Solid's own. [Crashes](../frontend/crashes.md) says why.

Then read [Solid 2 idioms](../frontend/idioms.md) and [Conventions](../frontend/conventions.md).

## The API types

The types are still defined in `shared/rust`, and only there. The frontend can't use the crate itself, so its TypeScript is generated and committed. After a change in `shared/rust`:

1. `task contract:generate` writes `frontend/src/contract/generated`.
2. `task frontend:client-meta` writes the client's own table of the endpoints.
3. `task frontend:check` shows every place that no longer fits.
4. Commit what the first two wrote. `task contract:check` fails in CI when it is missing; it compares with the last commit, so commit first.

[API contract](../frontend/contract.md) has the details, such as how an `Option` or an enum looks in TypeScript.

## Reading the old source

The old code is in the Git history. The last commit that had it is `db94722ae`:

```sh
git show db94722ae:frontend/apps/crates/utils/src/routes.rs
git grep -n "fn from_url" db94722ae -- frontend/apps
```

Comments in the new code name old files with a line, such as `frontend/apps/crates/utils/src/routes.rs:120`. The old code still changed while the new one was written, so most line numbers fit `4948c0ec2`, and a few files exist only in `db94722ae`. When the line does not fit in one, look in the other. A comment that starts with `Legacy behavior:` marks something that looks like a bug and is kept on purpose; `PB-...` is the number of that known bug ([Conventions](../frontend/conventions.md)).

To run the old frontend, clone the repo a second time into another folder and check out that commit there. It needs the old tools: Rust with the wasm target, and the Font Awesome token.

## An open branch that changes the old frontend

`frontend/apps` and `frontend/elements` are gone, and `task frontend:check` fails when a branch brings files back there. To move your work over:

1. Before you merge anything, save what the branch changed in the old frontend:

    ```sh
    git fetch origin
    git diff origin/sandbox...HEAD -- frontend/apps frontend/elements > ../old-frontend.diff
    ```

2. Merge `origin/sandbox` into the branch. Git reports a conflict for every old file you changed. Keep the deletion, also for files you added there:

    ```sh
    git rm -r --ignore-unmatch frontend/apps frontend/elements
    ```

3. Make the same changes in the new files, with the diff beside you ([Where things live](#where-things-live)).

Changes to `backend` and `shared` merge as usual. If the branch changed `shared/rust`, also regenerate [the API types](#the-api-types).

## Leftovers on disk

After you pull, the old folders stay on your disk, because git doesn't delete ignored files such as `target/` and `node_modules/`. When you have nothing of your own in them, delete `frontend/apps`, `frontend/elements` and `frontend/ts-utils`. The Rust build output alone can be many gigabytes.

## When something looks different

The new frontend should do the same as the old one, except for changes that were agreed. If something behaves differently, compare it with the old source, then report it as a bug.

*Checked against the code on 2026-12-25.*
