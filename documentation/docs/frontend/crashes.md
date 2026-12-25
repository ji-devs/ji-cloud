# Crashes

A crash is a value the code did not expect: missing data, an answer it cannot read, an index out of range. This page says what a crash does, which helper to call, and why memos and effects go through wrappers. `task frontend:check` enforces the mechanical rules (`frontend/build-utils/check-source.mjs`).
{ .lead }

## What a crash does

A crash stops the call or the task it happened in, and nothing else. Timers, audio, message handlers, open requests and the rest of the page go on. Nothing is reset or cleaned up.

What people see depends on the build:

| `JI_PANIC` | Builds | A crash |
|---|---|---|
| `overlay` | local | replaces the page with `<panic-message></panic-message>` and logs `panicked: ...` |
| `trap` | sandbox, release | leaves the page as it is, with one uncaught error in the console |

The value comes from the target. Sandbox and release accept only `trap`. A local build takes either (`JI_PANIC=trap task frontend:dev APP=home`), to see on your machine what users get. Only `plainPanic` in `frontend/src/lib/crash.ts` reads it.

## The helpers

They are in `frontend/src/lib/crash.ts`:

| Call | When | Outcome |
|---|---|---|
| `panic(message)` | this cannot happen | a crash; `PanicError` stops the caller |
| `unwrapSome(v)`, `expectSome(v, message)` | the value must be there | a crash when it is `null` or `undefined` |
| `unwrapOk(r)`, `expectOk(r, message)` | the result must be a success | a crash when it is an error |
| `index(items, i)` | the index must be in range | a crash when it is not |
| `unwrapJi`, `expectJi`, `unwrapOkJi`, `expectOkJi` | as above, for cases that report themselves differently | local and sandbox: a crash. Release: an ordinary error, `UnwrapJiError` |
| `repanic()` | code that runs again after its task crashed | a crash with its own message |

- The non-null assertion `x!` is refused: a `TypeError` from a missing value shows no overlay.
- `tsconfig.json` has `noUncheckedIndexedAccess`, so every index goes through `index()` or an explicit branch.
- Crash only where the page cannot go on. If missing data is normal, write the branch for it.

### Which helper a change should use

Crash behavior is part of what the tests pin. When you change a place that can crash, keep its helper. In new code, use `unwrapSome` and its family; show people a message for anything that can go wrong in normal use, such as a failed request.

## One crash, one error

In a `trap` build the uncaught error is the only trace of a crash, so each one must surface exactly once:

| Where it happens | `overlay` | `trap` |
|---|---|---|
| Event handler | overlay and console line; the throw is uncaught as well | the throw is uncaught: one `error` event |
| After an `await`, and no one catches it | the same | one unhandled rejection |
| A task of `createAsyncLoader`, or an error passed to `handleCrash` | overlay and console line, once | one `error` event, through `reportError` |
| Routed memo, effect, settled callback or cleanup | overlay and console line, once | the same, through `handleCrash` |
| The next run of a failed computation, or `repanic()` | overlay again, second console line | a second error |
| The page's boundary | overlay and console line, and a counted defect | one error, and a counted defect |

A function that catches a crash and does not rethrow it must pass it to `handleCrash`. Otherwise the crash disappears in a `trap` build. `handleCrash` handles each error object once.

### The page after a crash

In a `trap` build people go on using the page, so what the code left behind matters:

- State set before the crash stays set: a busy flag, a disabled button, an optimistic label. Do not reset it in a `finally`.
- A loader whose task crashed keeps loading until another task replaces it. Its open requests are not aborted. The first answer that still arrives, or the replacement, crashes once more; nothing else of the task runs.
- Other tasks do not wait for the crashed one.

## Memos and effects: `lib/routed`

An error in a Solid computation would stop the whole page. So product code never imports these from `solid-js`; it uses the wrappers in `frontend/src/lib/routed.ts`:

- `createMemo`, `createEffect`, `createRenderEffect`, `createTrackedEffect`, `createReaction`, `createProjection`, `createDeferred`
- `onSettled`, `onCleanup`, `createRoot`, `getOwner`, `runWithOwner`, `mapArray`, `repeat`

It also never passes a function to `createSignal`, `createStore`, `createOptimistic` or `createOptimisticStore`. The check refuses `export *` and `import()` of `solid-js` too, so every name stays visible to it.

```ts
const name = routedMemo(() => unwrapJi(courseName()));
routedEffect(
  () => name(),
  (value) => sendTitle(value),
);
routedRenderEffect(() => size(), (s) => resize(s));
routedOnSettled(() => startResizer(canvas, onResize));
routedOnCleanup(() => stopAudio());
```

Lists render through `<For>` and `<Repeat>`.

When a body throws, the wrapper:

- sends the error to `handleCrash`, and does not rethrow;
- marks the computation failed. A memo keeps its last value, so its readers are not woken. An effect does nothing more;
- never runs a cleanup that its apply returned, then or later;
- on its next run does not run the body, and crashes once more through `repanic()`. It read nothing, so it never runs again.

`routedOnSettled` routes a throw from its callback or from the cleanup it returns. It runs once, so it never crashes a second time.

### A routed body owns nothing

When a computation runs again, Solid first runs its cleanups and disposes the computations it made. A body that owned work would lose it on the failing run. So inside the functions passed to the wrappers:

- no `onCleanup`, no computation or root, no JSX, no component call, no `routed*` call;
- teardown of what an apply set up goes only through the cleanup that apply returns;
- a `routedMemo` returns data, never DOM.

Compute the value in the memo, and let the control flow that reads it (`<Show>`, `<For>`, `<Switch>`) create the elements. When the memo fails, the elements stay, with their timers and listeners.

This is checked twice:

- **In the source.** A routed body is a function literal passed to a `routed*` call, or a function of the same file passed by name. A function nested in it counts as inside only when it is a synchronous array callback (`map`, `filter`, `forEach`, ...). Import the wrappers by name: a namespace import of `lib/routed` is refused.
- **When it runs.** A `routed*` call inside a body counts a defect, also when a helper function makes it. So does a `routed*` call without an owner: in an event handler, in a timer, or after an `await`. Nothing would ever dispose it.

Two limits to know:

- A helper that returns `<Child/>` from a routed body is caught at run time only in a production build of Solid.
- Component setup code that crashes under a control flow still reaches the page's boundary. Move what can crash into a `routedMemo` of data.

Solid runs an effect's previous cleanup before its next apply. When the new apply throws, the previous cleanup has already run, and the failed apply has none.

### Reading a routed memo: `emitted()`

A memo whose first run failed has no value. How to read a memo depends on where you are:

| Where | How | Without a value |
|---|---|---|
| The first function of `routedMemo`, `routedEffect`, `routedRenderEffect` | `name()` | the run ends quietly, and runs again when another source changes |
| JSX, handlers, component bodies | `emitted(name)` | `undefined` |
| An apply, a settled callback, a cleanup | `emitted(name)`, or take the value from the compute | `undefined` |

`emitted()` tracks like an ordinary read. It gives the value, the last value of a failed memo, or `undefined`:

```tsx
<p>{emitted(name)}</p>
<Show when={emitted(item)}>...</Show>
```

- `undefined` means "nothing to show yet", not false. `<Show when={emitted(flag)} fallback={...}>` is wrong when the fallback is the false branch: write out the three cases.
- Put the side effects of a derived memo after its reads, because the body runs up to the read that has no value.
- Do not read a routed memo inside `untrack()` in a compute: nothing would wake the compute again.
- Keep a routed memo in a variable of its own, not in an object or an array, and do not rename the wrappers. The check refuses both.
- A direct read elsewhere of a memo without a value counts a defect and throws `NoValueError`. The check refuses it where it can see the memo; props and class fields are caught at run time.

The bodies are never async: `task frontend:check` refuses that. Load data with [`createAsyncLoader`](conventions.md#state).

## The boundary is the last resort

Each entry wraps its page in `<CrashBoundary>` (`frontend/src/ui/crash-boundary.tsx`), the only place with `<Errored>`. It catches what the wrappers cannot: an expression in JSX that throws. That is a defect of the code, because the page's computations then wait until the expression stops throwing.

Defects are counted (`portingDefects` in `lib/crash.ts`). The unit tests (`frontend/src/ui/testing.ts`) fail when the count is not zero.

So an expression that can throw goes into a memo:

```tsx
// Not this: the throw reaches the boundary.
<h2>{unwrapJi(name())}</h2>

// This: the memo routes its own crash, and the heading stays empty.
const title = routedMemo(() => unwrapJi(name()));
<h2>{emitted(title)}</h2>
```

## Errors outside computations

- Event handlers and code after an `await` have no boundary. A throw there is an uncaught error, and the page goes on.
- A `catch` outside tests binds the error and starts with `rethrowIfCrash(error)`. The second argument of `.then(` is `handleCrash`, or a function that starts the same way.
- No window-wide `error` listener shows the overlay. Only the helpers do.

*Checked against the code on 2026-12-25.*
