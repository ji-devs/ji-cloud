# Solid 2 idioms

How this repo writes Solid 2 (`solid-js` 2.0.5, `@solidjs/web` 2.0.5). It is not Solid 1 and not React. Before writing components, read `frontend/node_modules/solid-js/CHEATSHEET.md` and the `solid-2.0` skill in `frontend/node_modules/solid-js/skills/` (after `task frontend:install`). Every example below is included from `frontend/src/ui/solid-idioms.test.tsx`, which compiles in `task frontend:check` and runs in `task frontend:test`.
{ .lead }

## Signals, memos and props

Read a signal by calling it. Pass values to components, not accessors (`step={2}`, `value={count()}`), and read props as `props.x`, never destructured. Text comes from `STR_` constants.

```tsx
--8<-- "frontend/src/ui/solid-idioms.test.tsx:signals"
```

An attribute can be written again though its value is the same, whenever a signal behind it changes, and only in the production build: a unit test does not show it. That matters where writing has an effect of its own, such as the `src` of an `<img>` that failed to load, which loads (and fails) again. Put a memo in between there, as in `pages/admin/images/meta/sections/ai-edit/ai-edit.tsx`.

A write is visible after the next microtask or `flush()`: `setCount(1); count()` still returns the old value. Tests call `flush()` before asserting.

## Effects and cleanup

!!! note "Product code uses the wrappers"
    The examples show Solid's own functions. In product code write `routedMemo`, `routedEffect`, `routedOnSettled` and `routedOnCleanup` instead of `createMemo`, `createEffect`, `onSettled` and `onCleanup`. They take the same arguments. [Crashes](crashes.md#memos-and-effects-librouted) says why.

`createEffect` takes two functions: the first tracks what it reads, the second does the side effect and returns nothing or a cleanup function. Component setup and teardown (timers, listeners, observers) goes in `onSettled`, returning the cleanup. No writes in a component body, a memo or an effect's first function.

```tsx
--8<-- "frontend/src/ui/solid-idioms.test.tsx:effects"
```

## Stores and lists

Stores come from `solid-js` and are written through a draft. `<For>` is keyed by identity; `keyed={false}` replaces Solid 1's `<Index>` and hands you an accessor.

```tsx
--8<-- "frontend/src/ui/solid-idioms.test.tsx:stores"
```

## Conditions and context

The context object is its own provider (`<Direction value="rtl">`). A context without a default throws when no provider is mounted. `<Show>` hands its child an accessor of the narrowed value.

```tsx
--8<-- "frontend/src/ui/solid-idioms.test.tsx:context"
```

## Errors

Only the page's top-level boundary (`frontend/src/ui/crash-boundary.tsx`) uses `<Errored>`; `task frontend:check` refuses it anywhere else. Code never recovers from a crash: every `catch` clause and every `.catch(` callback outside tests binds the error and starts with `rethrowIfCrash(error)` (from `frontend/src/contract/crash.ts`, re-exported by `frontend/src/lib/crash.ts`), which rethrows `PanicError` and `UnwrapJiError` and returns for anything else.

## Async data

Pages and modules load data with `createAsyncLoader` (`frontend/src/lib/async-loader.ts`) and the typed client, and put the answer in state. The view shows what the state holds, and a waiting sign while it holds nothing. `loadData` in `frontend/src/pages/classroom/jig-codes/state.ts` is a small example.

Solid has its own way: a memo that returns a promise, with `<Loading>` (Solid 1's `<Suspense>`) around what reads it. `task frontend:check` refuses that in product code, because a page never reads a pending value. You may meet it in Solid's documentation; it looks like this:

```tsx
--8<-- "frontend/src/ui/solid-idioms.test.tsx:async"
```

## Do not use

Solid 1 names and paths fail `task frontend:check`: `solid-js/web`, `solid-js/store`, `createResource`, `onMount`, `Suspense`, `ErrorBoundary`, `Index`, `mergeProps`/`splitProps` (use `merge`/`omit`), `batch`, `produce`, `createSelector`, `startTransition`, `on(...)`, `classList`, `use:`, `on:`. The full list is `SOLID1_NAMES` in `frontend/build-utils/check-source.mjs`.

*Checked against the code on 2026-12-25.*
