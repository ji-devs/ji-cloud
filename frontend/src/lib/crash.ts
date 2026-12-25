// Crash outcomes: the one place that reproduces the panic hook and the unwrap_ji/expect_ji modes.
//
// Owns: replacing the document body with <panic-message> (frontend/apps/crates/utils/src/panic_hook.rs:18-22),
// the build-target switch of frontend/apps/crates/utils/src/unwrap.rs, and the crash table that routes an error
// caught in a computation (handleCrash). Consumers: every code path that ends in panic!/todo!/unreachable!/
// unwrap/expect/an index (use `panic`, `unwrapSome`, `expectSome`, `unwrapOk`, `expectOk`, `index`) or in
// unwrap_ji/expect_ji (use `unwrapJi`, `expectJi`, `unwrapOkJi`, `expectOkJi`); lib/routed (the computation
// wrappers and the porting-defect counter); ui/crash-boundary (the backstop); lib/api for the request builder's own unwrap_ji calls.
// Cases: crash.test.ts.
//
// What a plain panic does is decided in one function, `plainPanic`: panic(), handleCrash and the re-panic of a
// failed computation all go through it. A local build shows the overlay. A sandbox or release build traps: the DOM
// stays as it is, the code that panicked stops, and the panic surfaces as one uncaught error, as the optimized Rust
// builds do, which have no panic hook. The
// mode is a build setting, separate from the target (lib/env PANIC_MODE).
import { PanicError, rethrowIfCrash, UnwrapJiError, type Result } from "../contract/index";

// The classes and the catch guard live in the contract layer; this module adds the DOM side.
export { PanicError, rethrowIfCrash, UnwrapJiError };
import { isDebugLog, PANIC_MODE, REMOTE_TARGET, type RemoteTarget } from "./env";

/** What the body is replaced with. */
export const PANIC_MESSAGE_HTML = "<panic-message></panic-message>";

/** The message unwrap_ji passes to expect_ji (frontend/apps/crates/utils/src/unwrap.rs:13). */
export const UNWRAP_JI_MESSAGE = "`unwrap_ji` failed";

/** External contract: the unit-test teardown (ui/testing.ts) reads the porting-defect counter under this window property. */
export const PORTING_DEFECT_COUNT_PROPERTY = "__jiCrashBackstopCount";

// Outside a browser (no window) the count lives here; in a document it lives in the window property itself, so
// the count is one per document and the unit-test teardown can read and reset it without importing this module.
let countWithoutWindow = 0;

function readPortingDefects(): number {
  if (typeof window === "undefined") return countWithoutWindow;
  const value: unknown = Reflect.get(window, PORTING_DEFECT_COUNT_PROPERTY);
  return typeof value === "number" ? value : 0;
}

function writePortingDefects(count: number): void {
  if (typeof window === "undefined") countWithoutWindow = count;
  else Reflect.set(window, PORTING_DEFECT_COUNT_PROPERTY, count);
}

/**
 * Counts one porting defect: an error reached the page's backstop (ui/crash-boundary.tsx), a routed body created a
 * computation or a cleanup (lib/routed), or a routed memo with no value was read outside a compute. No
 * production behaviour depends on it; the unit-test teardown asserts it is zero.
 */
export function countPortingDefect(): void {
  writePortingDefects(readPortingDefects() + 1);
}

/** How many porting defects this document counted. */
export function portingDefects(): number {
  return readPortingDefects();
}

/** For tests that cause a porting defect on purpose (check-source allows it only in tests). */
export function resetPortingDefects(): void {
  writePortingDefects(0);
}

/**
 * The panic of a task woken after it panicked: its RefCell is still borrowed by the abandoned poll
 * (wasm-bindgen-futures-0.4.50/src/task/singlethread.rs:103).
 */
export const REPANIC_MESSAGE = "RefCell already borrowed";

/** Option::unwrap on None (core/src/option.rs). */
export const OPTION_UNWRAP_MESSAGE = "called `Option::unwrap()` on a `None` value";

/** Replaces the body with the overlay (when there is a body), then logs, in the order of the hook (panic_hook.rs:16-19). */
function writePanicOverlay(message: string): void {
  const body = typeof document === "undefined" ? null : document.body;
  if (body !== null) body.innerHTML = PANIC_MESSAGE_HTML;
  console.error(`panicked: ${message}`);
}

/**
 * The outcome of a plain Rust panic in this build: the one place that knows the panic mode (lib/env PANIC_MODE) and
 * the only caller of the overlay writer (both pinned by crash.test.ts).
 *   overlay  the panic hook ran: the overlay and the console line, once, where the panic happens. A PanicError that
 *            handleCrash receives has shown it already.
 *   trap     no hook: no DOM change and no console line of its own, only the uncaught error. An error on its way up
 *            (`thrown`) becomes one by itself, in an event handler or as the rejection of an async function; one
 *            that a computation or a task wrapper caught (`caught`) goes no further, so it is reported here.
 */
function plainPanic(error: unknown, at: "thrown" | "caught"): void {
  if (PANIC_MODE === "trap") {
    if (at === "caught") reportError(error);
    return;
  }
  if (at === "caught" && error instanceof PanicError) return;
  writePanicOverlay(error instanceof Error ? error.message : String(error));
}

/** The outcome of a panic in this build (plainPanic); stops the caller with PanicError. */
export function panic(message: string): never {
  const error = new PanicError(message);
  plainPanic(error, "thrown");
  throw error;
}

/**
 * The re-panic of a computation or task that runs again after it failed. Code continuing after an await whose task
 * already failed calls it at that site.
 */
export function repanic(): never {
  return panic(REPANIC_MESSAGE);
}

// Errors already routed: a failure is handled once, whether the wrapper or the backstop meets it first, and
// however often a reader meets it again.
const handled = new WeakSet<object>();

/**
 * Routes one error caught in a computation or in a task no caller awaits. The error goes no further, so whatever
 * the console shows of it is reported here. The table:
 *   PanicError     overlay mode: panic() already showed the outcome, nothing more. Trap mode: reported.
 *   UnwrapJiError  (release target only) no overlay and no DOM change in either mode; reported as an uncaught error
 *                  (reportError), as the exception escaping the wasm call surfaced (unwrap.rs:35-51, thrown
 *                  inside a queueMicrotask task, wasm-bindgen-futures-0.4.50/src/queue.rs).
 *   anything else  a plain Rust panic. Overlay mode: the overlay and the console line. Trap mode: reported.
 * Each error object is handled once.
 */
export function handleCrash(error: unknown): void {
  if (typeof error === "object" && error !== null) {
    if (handled.has(error)) return;
    handled.add(error);
  }
  if (error instanceof UnwrapJiError) {
    reportError(error);
    return;
  }
  plainPanic(error, "caught");
}

/** Option::unwrap. `null` and `undefined` are None. */
export function unwrapSome<T>(value: T | null | undefined): T {
  return value === null || value === undefined ? panic(OPTION_UNWRAP_MESSAGE) : value;
}

/** Option::expect. */
export function expectSome<T>(value: T | null | undefined, message: string): T {
  return value === null || value === undefined ? panic(message) : value;
}

/** Result::unwrap: "called `Result::unwrap()` on an `Err` value: {error:?}" (core/src/result.rs). */
export function unwrapOk<T, E>(result: Result<T, E>): T {
  return result.ok ? result.value : panic(`called \`Result::unwrap()\` on an \`Err\` value: ${debugString(result.error)}`);
}

/** Result::expect: "{message}: {error:?}". */
export function expectOk<T, E>(result: Result<T, E>, message: string): T {
  return result.ok ? result.value : panic(`${message}: ${debugString(result.error)}`);
}

/** Slice indexing `items[at]`: out of range panics with Rust's bounds message (core/src/slice/index.rs). */
export function index<T>(items: readonly T[], at: number): T {
  if (!Number.isInteger(at) || at < 0 || at >= items.length) {
    return panic(`index out of bounds: the len is ${items.length} but the index is ${at}`);
  }
  // In range: the element exists (an array hole cannot come from a decoded Vec).
  return items[at] as T;
}

export interface UnwrapJi {
  /** Option::unwrap_ji: `null` and `undefined` are None. */
  unwrapJi<T>(value: T | null | undefined): T;
  /** Option::expect_ji. */
  expectJi<T>(value: T | null | undefined, message: string): T;
  /** Result::unwrap_ji. */
  unwrapOkJi<T, E>(result: Result<T, E>): T;
  /** Result::expect_ji. */
  expectOkJi<T, E>(result: Result<T, E>, message: string): T;
}

/**
 * The unwrap_ji/expect_ji family for one build target. With debug_log (local, sandbox) a failure is a panic, with
 * the outcome of any other panic in this build (plainPanic), then PanicError. Without it (release) wasm-bindgen's
 * expect_throw throws a plain Error carrying only the message (UnwrapJiError) and leaves the DOM as it was (unwrap.rs:35-51; release builds have no debug_assertions, so
 * throw_str gets the message without a location).
 */
export function createUnwrapJi(target: RemoteTarget): UnwrapJi {
  const debugLog = isDebugLog(target);
  const failNone = (message: string): never => {
    if (debugLog) panic(message);
    throw new UnwrapJiError(message);
  };
  // Rust's Result::expect formats "{message}: {error:?}"; expect_throw uses the message alone.
  const failErr = (message: string, error: unknown): never => {
    if (debugLog) panic(`${message}: ${debugString(error)}`);
    throw new UnwrapJiError(message);
  };
  const expectJi = <T>(value: T | null | undefined, message: string): T =>
    value === null || value === undefined ? failNone(message) : value;
  const expectOkJi = <T, E>(result: Result<T, E>, message: string): T =>
    result.ok ? result.value : failErr(message, result.error);
  return {
    unwrapJi: (value) => expectJi(value, UNWRAP_JI_MESSAGE),
    expectJi,
    unwrapOkJi: (result) => expectOkJi(result, UNWRAP_JI_MESSAGE),
    expectOkJi,
  };
}

function debugString(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return JSON.stringify(error);
  try {
    return JSON.stringify(error) ?? String(error);
  } catch (stringifyError) {
    rethrowIfCrash(stringifyError);
    return String(error);
  }
}

/** The family for this build. */
export const { unwrapJi, expectJi, unwrapOkJi, expectOkJi } = createUnwrapJi(REMOTE_TARGET);
