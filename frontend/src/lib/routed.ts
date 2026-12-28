// The Solid computations product code uses, each routing its own crash.
//
// Owns: routedMemo, routedEffect, routedRenderEffect, routedOnSettled, routedOnCleanup, withoutOwner and emitted, the only way
// code outside this module and ui/crash-boundary.tsx creates a memo, an effect, a settled callback or an owner
// cleanup (check-source). A Solid computation stands for one Rust signal task. A panic in one task leaves every
// other task running, and the panicked task panics once more on its next wake, then never runs again
// (wasm-bindgen-futures-0.4.50/src/task/singlethread.rs:103-114: the abandoned poll keeps the RefCell borrowed
// and the queued flag set). So when a body throws, its wrapper:
//   - routes the error through lib/crash handleCrash, which shows the overlay or reports the error (the build's panic
//     mode), and does not rethrow, so no boundary holds the page;
//   - marks the computation failed; a memo keeps its last value, an effect does nothing more;
//   - never runs the cleanup that the apply of a failed computation returned, then or at disposal;
//   - on its next run does not run the body, reads no signal (so it never runs again) and re-panics through
//     lib/crash repanic(), routed like a throw from the body.
// A routed body owns nothing: it computes a value (a memo) or performs a side effect (an apply), and does not call
// onCleanup, create a computation or a root, or create JSX. So Solid's teardown of a computation's last run, which
// happens when it re-runs and before the wrapper's body is called, has nothing to dispose. The subtree that
// depends on a value is created by the JSX control flow that reads it (<Show>, <For>, <Switch>), in that control
// flow's owner: when the memo fails it keeps its last value, the control flow does not re-run, and the subtree
// stays live, as a dominator child did after the closure producing the next one panicked.
// At run time every user body and cleanup runs in a frame that records the owner at entry. A call counts as "in
// the body" when the owner now is that same owner, so a computation the body merely wakes (a lazy children()
// memo building a component) is not in it. A routed* call in the body, or with no owner at all (after an await, in
// a handler: nothing would ever dispose it), is a porting defect (lib/crash countPortingDefect) and then proceeds
// unchanged. check-source enforces the same lexically.
// A memo whose first run fails has no value. Its accessor throws NoValueError. Only a compute (memo or effect)
// reads a routed memo directly: there the read means "not emitted yet", the compute ends and runs again when a
// source changes, as a Rust signal that never emitted wakes nothing downstream (a memo keeps its last value or
// has none; an effect keeps its last computed value, so neither its cleanup nor its apply runs). The compute's
// body does run up to that read. Everywhere else (JSX, handlers, applies, settled callbacks, cleanups) a routed
// memo is read through emitted(), which gives undefined while there is no value: an empty text node, an absent
// attribute or no child, as a dominator binding whose signal never emitted. A direct read with no value outside
// a compute is a porting defect: the body ends there, without a crash outcome.
// NotReadyError (a pending async value) passes through a compute, an apply and a settled callback, which Solid
// runs again when the value lands; in a cleanup, which has no later run, it is a porting defect and is dropped.
// Consumers: every page, module and ui component with a derived value, an effect or mount-time setup.
// Cases: lib/routed.test.ts, ui/crash-boundary.test.tsx.
import {
  createEffect,
  createMemo,
  createRenderEffect,
  getObserver,
  getOwner,
  isDisposed,
  NotReadyError,
  onCleanup,
  onSettled,
  runWithOwner,
  type Accessor,
  type EffectOptions,
  type Owner,
} from "solid-js";
import { countPortingDefect, handleCrash, repanic } from "./crash";

/** Thrown by a routed memo's accessor when the memo never produced a value (its first run failed). */
export class NoValueError extends Error {
  override name = "NoValueError";
  /** Already counted as a porting defect (a read outside a compute), so the backstop does not count it. */
  counted = false;
  constructor() {
    super("read of a computation that never produced a value");
  }
}

const NO_VALUE: unique symbol = Symbol("no value");
type NoValue = typeof NO_VALUE;

/** One running user body: the owner when it was entered, and whether it is a tracked compute. */
interface Frame {
  owner: Owner | null;
  tracked: boolean;
}

const frames: Frame[] = [];

/** Runs a user body in a frame. `tracked`: a memo or effect compute; false for an apply, a callback or a cleanup. */
function inBody<R>(tracked: boolean, body: () => R): R {
  frames.push({ owner: getOwner(), tracked });
  try {
    return body();
  } finally {
    frames.pop();
  }
}

/** Whether the code running now is a routed body itself, not a computation that body woke. */
function currentFrame(): Frame | undefined {
  const top = frames[frames.length - 1];
  return top !== undefined && getOwner() === top.owner ? top : undefined;
}

/** A routed* call inside a routed body, or with no owner, is a porting defect (counted once); it then proceeds. */
function checkNotInBody(): void {
  if (currentFrame() !== undefined || getOwner() === null) countPortingDefect();
}

/** The failure state of one computation. */
class Failure {
  failed = false;

  /** Routes a throw from a body: NotReadyError passes, NoValueError ends the body quietly, anything else fails it. */
  route(error: unknown): void {
    if (error instanceof NotReadyError) throw error;
    if (error instanceof NoValueError) return;
    this.failed = true;
    handleCrash(error);
  }

  /** The next run of a failed computation: no body and no read, so this is its last run, and one re-panic. */
  repanicOnce(): void {
    try {
      repanic();
    } catch (error) {
      handleCrash(error);
    }
  }
}

/** Routes a throw from a cleanup, which runs once: a pending read there can never be honoured. */
function routeCleanupError(error: unknown): void {
  if (error instanceof NoValueError) return;
  if (error instanceof NotReadyError) {
    countPortingDefect();
    return;
  }
  handleCrash(error);
}

declare const routedBrand: unique symbol;

/** The accessor of a routed memo. Outside a compute it is read through emitted(). */
export type RoutedAccessor<T> = Accessor<T> & { readonly [routedBrand]: true };

// The node behind each routed accessor, for emitted().
const nodes = new WeakMap<Accessor<unknown>, Accessor<unknown>>();

export interface RoutedMemoOptions<T> {
  /** Equality of two values the memo produced (default ===); an equal value does not notify readers. */
  equals?: (prev: T, next: T) => boolean;
  /** Debug name (dev builds only). */
  name?: string;
}

/** A value a routed memo can hold: not an async iterable, whose errors would bypass the wrapper. */
type NotIterable<T> = T extends AsyncIterable<unknown> ? never : T;

/**
 * A memo whose throw (or rejection) is routed to the crash table instead of the page's boundary. Returns data. An
 * async compute reads routed memos and creates nothing after its first await (there is no owner and no tracking).
 */
export function routedMemo<T>(
  compute: (prev: T | undefined) => NotIterable<T> | PromiseLike<NotIterable<T>>,
  options: RoutedMemoOptions<T> = {},
): RoutedAccessor<T> {
  checkNotInBody();
  const failure = new Failure();
  let last: T | NoValue = NO_VALUE;
  const settle = (value: NotIterable<T>): T => {
    last = value;
    return value;
  };
  const routeAndKeep = (error: unknown): T | NoValue => {
    failure.route(error);
    return last;
  };
  const userEquals = options.equals;
  const node = createMemo<T | NoValue>(
    () => {
      if (failure.failed) {
        failure.repanicOnce();
        return last;
      }
      try {
        const result = inBody(true, () => compute(last === NO_VALUE ? undefined : last));
        if (isPromiseLike(result)) {
          return Promise.resolve(result).then(settle, routeAndKeep);
        }
        return settle(result);
      } catch (error) {
        return routeAndKeep(error);
      }
    },
    {
      equals: (a, b) => a === b || (userEquals !== undefined && a !== NO_VALUE && b !== NO_VALUE && userEquals(a, b)),
      ...(options.name === undefined ? {} : { name: options.name }),
    },
  );
  const read = (): T => {
    const value = node();
    if (value !== NO_VALUE) return value;
    const error = new NoValueError();
    // A tracked compute frame with no observer is a read inside untrack(): no later wake, so it counts too.
    if (currentFrame()?.tracked !== true || getObserver() === null) {
      error.counted = true;
      countPortingDefect();
    }
    throw error;
  };
  nodes.set(read, node);
  // The brand is a type only; the accessor is the plain function.
  return read as RoutedAccessor<T>;
}

/**
 * Reads a routed memo outside a compute (JSX, handlers, applies, settled callbacks, cleanups). Tracks like a read
 * of the memo; gives its value, the last value of a failed memo, or undefined while it has never produced one.
 * Never throws NoValueError; NotReadyError passes through. `undefined` means "nothing rendered", not false.
 */
export function emitted<T>(memo: RoutedAccessor<T>): T | undefined {
  const node = nodes.get(memo);
  if (node === undefined) return memo();
  const value = node();
  // The node holds a T or NO_VALUE (routedMemo).
  return value === NO_VALUE ? undefined : (value as T);
}

/** A synchronous compute result: an effect's compute may not return a promise. */
type Sync<T> = T extends PromiseLike<unknown> ? never : T;

/** routedEffect's apply: the value of this run and of the last applied run; may return a cleanup. */
export type RoutedApply<T> = (value: T, prev: T | undefined) => (() => void) | void;

function routedEffectParts<T>(compute: () => Sync<T>, apply: RoutedApply<T>) {
  const failure = new Failure();
  let prev: T | undefined;
  let lastComputed: T | NoValue = NO_VALUE;
  // Set when a run keeps the last computed value (no value read, or the re-panic run). Solid still calls the
  // previous cleanup and the apply for an identical value; while this is set the wrapper turns both into nothing,
  // as a Rust signal task whose source stopped emitting did nothing.
  // The first value after such a run that is identical to the kept one is suppressed too: the episode with no
  // value is then invisible, as if the source never stopped emitting.
  let suppress = false;
  let keptLast = false;
  let givenCleanup: (() => void) | undefined;
  // The effect's own node, to tell its disposal from the cleanup-before-apply of a suppressed run: a cleanup owed
  // to what the last apply set up still runs when the effect is disposed before that apply.
  let effectNode: Owner | null = null;
  const keepLast = (): T | NoValue => {
    if (lastComputed !== NO_VALUE) {
      suppress = true;
      keptLast = true;
    }
    return lastComputed;
  };
  const wrappedCompute = (): T | NoValue => {
    effectNode = getOwner();
    if (failure.failed) {
      failure.repanicOnce();
      return keepLast();
    }
    try {
      const value = inBody(true, compute);
      suppress = keptLast && value === lastComputed;
      keptLast = false;
      lastComputed = value;
      return value;
    } catch (error) {
      failure.route(error);
      return keepLast();
    }
  };
  const wrappedApply = (value: T | NoValue): (() => void) | void => {
    if (suppress) {
      suppress = false;
      return givenCleanup;
    }
    givenCleanup = undefined;
    if (value === NO_VALUE) return;
    let cleanup: (() => void) | void;
    try {
      cleanup = inBody(false, () => apply(value, prev));
    } catch (error) {
      failure.route(error);
      return;
    }
    prev = value;
    if (cleanup === undefined) return;
    const userCleanup = cleanup;
    givenCleanup = () => {
      // A run that kept its last value leaves what that value set up in place.
      if (suppress && !(effectNode !== null && isDisposed(effectNode))) return;
      // A failed computation runs no cleanup, then or at disposal: a panicked task was never dropped.
      if (failure.failed) return;
      try {
        inBody(false, userCleanup);
      } catch (error) {
        routeCleanupError(error);
      }
    };
    return givenCleanup;
  };
  return { wrappedCompute, wrappedApply };
}

/** createEffect(compute, apply) with the throw of either phase routed to the crash table. */
export function routedEffect<T>(compute: () => Sync<T>, apply: RoutedApply<T>, options?: EffectOptions): void {
  checkNotInBody();
  const { wrappedCompute, wrappedApply } = routedEffectParts(compute, apply);
  createEffect<T | NoValue>(wrappedCompute, wrappedApply, options);
}

/** createRenderEffect(compute, apply) with the throw of either phase routed to the crash table. */
export function routedRenderEffect<T>(compute: () => Sync<T>, apply: RoutedApply<T>, options?: EffectOptions): void {
  checkNotInBody();
  const { wrappedCompute, wrappedApply } = routedEffectParts(compute, apply);
  createRenderEffect<T | NoValue>(wrappedCompute, wrappedApply, options);
}

/**
 * onSettled(callback) with the throw of the callback or of its cleanup routed to the crash table. A failed
 * callback's cleanup never runs. The callback runs once, so there is no re-panic; a pending read in it passes
 * through and Solid runs it again when the value lands.
 */
export function routedOnSettled(callback: () => (() => void) | void): void {
  checkNotInBody();
  const failure = new Failure();
  onSettled(() => {
    let cleanup: (() => void) | void;
    try {
      cleanup = inBody(false, callback);
    } catch (error) {
      failure.route(error);
      return;
    }
    if (cleanup === undefined) return;
    const userCleanup = cleanup;
    return () => {
      try {
        inBody(false, userCleanup);
      } catch (error) {
        routeCleanupError(error);
      }
    };
  });
}

/**
 * onCleanup(fn) for a component body, with a throw from `fn` routed to the crash table: the only way product code
 * registers an owner cleanup (the counterpart of after_removed and of a drop). A read with no value ends it quietly
 * (counted); a pending read is a porting defect and is dropped.
 */
export function routedOnCleanup(fn: () => void): void {
  checkNotInBody();
  onCleanup(() => {
    try {
      inBody(false, fn);
    } catch (error) {
      routeCleanupError(error);
    }
  });
}

/** Runs what makes a root of its own (render) so that it does not go with the component whose code happens to run it. */
export function withoutOwner(fn: () => void): void {
  runWithOwner(null, fn);
}

function isPromiseLike<T>(value: T | PromiseLike<T>): value is PromiseLike<T> {
  return (typeof value === "object" || typeof value === "function") && value !== null && "then" in value && typeof value.then === "function";
}
