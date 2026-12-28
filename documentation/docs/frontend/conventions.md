# Conventions

How frontend code is named, commented and checked. `task frontend:check` enforces the mechanical rules (`frontend/build-utils/check-source.mjs`, which reads TypeScript with the compiler's own parser) and refuses a file or an export that nothing uses, or only a test (`frontend/build-utils/check-unused.mjs`); a review looks after the rest.
{ .lead }

## Names

- Files and directories: kebab-case. One exported component per `.tsx` file, named after it (`sticker-text.tsx` exports `StickerText`).
- Primitives and hooks: camelCase starting with `create` or `use`.
- A feature is three files: `state.ts` (`create<Feature>State`: signals, stores, derived values), `actions.ts` (side effects that take the state) and `<feature>.tsx` (the view).
- Module kinds use the name from the address in paths (`card-quiz`, `drag-drop`) and the `ModuleKind` spelling in types (`CardQuiz`), never the key in the saved body (`memoryGame`).
- `asset` for code that JIGs, playlists, courses and resources share; the specific word otherwise.
- Types generated from Rust keep their names. A hand-written type never reuses one; an adapter is called `<Generated>To<Local>` or `<Local>To<Generated>`.
- Texts people see are top-level `STR_` constants, outside JSX. The interface is English only.
- CSS: CSS modules with camelCase class names; global variables only in `frontend/src/ui/styles/tokens.css`.
- Callbacks are `on<Verb><Object>` props; components do not talk through DOM events.

The rules for the components themselves are in [Components and styles](components.md#component-rules).

## State

- `createMutable` in `frontend/src/lib/mutable.ts` is a value that both plain code and the view read: `get()` and `set()` at once, `signal()` where the view should follow it. State objects are mostly made of these.
- Derived values and side effects go through the `routed*` wrappers in `frontend/src/lib/routed.ts`, not through Solid's own functions. [Crashes](crashes.md#memos-and-effects-librouted) says why.
- `createAsyncLoader` in `frontend/src/lib/async-loader.ts` runs one request at a time: a new load cancels the one before it. A page never reads a pending value: `<Loading>`, `lazy`, `isPending` and async computes are refused by `task frontend:check`. Put the answer in state.

## Comments

Comment why, not what, in the present tense. Every shared file and every module kind starts with a header comment: what it owns, who uses it, and which tests cover it. Some comments start with a fixed phrase, so that they can be found and checked:

| Phrase | When | Must contain |
|---|---|---|
| `Legacy behavior:` | behavior that looks like a bug and is kept on purpose | the source `path:line` it comes from and the ID of the known bug (`PB-...`) |
| `Differs from <kind>:` | a difference from a sibling kind | the source `path:line` |
| `External contract:` | a name, address, storage key or message that another system depends on | who depends on it |

In the files of the [TypeScript reference](https://ji-devs.github.io/ji-cloud/typescript/) (the messages and the API types), a `/** */` comment is published. Write it for someone who doesn't have the code open: what it means, who sends it and when. Keep notes about the old source in a `//` comment above it.

**Known bugs: `PB-...`.** A number such as `PB-Q-memory-08` is a known bug of the old frontend that was kept on purpose, so that the rewrite changed nothing for users. All of them are listed in one GitHub issue of this repo, with links to the lines; search the repo's issues for the number to find it. Do not fix one in passing: agree on it first, then change the code and its test, remove the comments with its number, and tick it off in the issue.

**Old paths.** `frontend/apps/crates/...`, `frontend/elements/...` and names like `state.rs:120` in comments are files of the old frontend, which is no longer in the tree. [For developers of the old frontend](../migration/index.md#reading-the-old-source) shows how to open one.

Timing and other magic numbers say where they come from. An adapter for an oddity of the JSON names the Rust attribute that causes it.

Not allowed: commented-out code, `TODO`, `FIXME`, `XXX` or `HACK` (open an issue instead), and remarks about earlier versions ("ported from", "used to", "as before").

## Types

- No `any`, and no blanket cast: `as unknown as T`, `as any` or `<T>x`.
- `as T` is allowed only under `frontend/src/contract/` and `frontend/src/lib/`, where outside data comes in, and in tests. Elsewhere use narrowing, or a guard from `lib`.
- No `x!`. Use a helper of `frontend/src/lib/crash.ts`, such as `unwrapSome`.
- No `@ts-ignore`, `@ts-nocheck` or lint suppressions. `@ts-expect-error` appears only in `type-tests/`.

## Errors

- Every `catch` and every `.catch(` callback outside tests binds the error and starts with `rethrowIfCrash(error)`, so that a crash is never swallowed. [Crashes](crashes.md) explains crashes.
- `<Errored>` appears only in the page's boundary, `frontend/src/ui/crash-boundary.tsx`.
- An `import()` or `new URL(<path>, import.meta.url)` has a literal path, in tests too.

## Solid 2 only

Solid 1 names and paths do not exist here: no `solid-js/web` or `solid-js/store`, no `createResource`, `onMount`, `Suspense`, `Index`, `mergeProps` or `splitProps`, no `classList`, `use:` or `on:` in JSX. The check also fails when an installed package depends on Solid 1, or when more than one `solid-js` is installed. See [Solid 2 idioms](idioms.md).

## Packages

Product code may import `solid-js` and `@solidjs/web`; tests also `vitest` and `node:` modules. A few packages are allowed in one file each (`SINGLE_FILE_PACKAGES`). Adding a package is a change to these lists in `frontend/build-utils/check-source.mjs`, so a review always sees it.

*Checked against the code on 2026-12-25.*
