// A page-lifetime value with a synchronous read and a reactive read: the counterpart of futures_signals' Mutable.
//
// Owns: createMutable. A Solid signal read returns the last flushed value, while Mutable::get right after
// Mutable::set returned the new one, and handlers rely on that. So `get` reads the current value at once,
// untracked, and `signal` is the reactive read (a write is visible after the flush). `set` always notifies, also
// for an equal value, as Mutable::set did; a reader that must skip equal values goes through routedMemo.
// Consumers: lib (user-facing records such as editable-asset, drag), and every state record that holds one.
// Cases: mutable.test.ts.
import { createSignal, type Accessor } from "solid-js";

export interface Mutable<T> {
  /** get / get_cloned / lock_ref: the value now, untracked. Do not mutate it in place. */
  get(): T;
  /** signal / signal_cloned: the tracked read, for computes and JSX. */
  readonly signal: Accessor<T>;
  /** set: visible to `get` at once, to `signal` after the flush. */
  set(value: T): void;
  /** set to a value made from the current one (lock_mut). Returns the new value. */
  update(change: (current: T) => T): T;
  /** set_neq: notifies only when the value differs (===). */
  setNeq(value: T): void;
  /** replace: sets and returns the value it replaced. */
  replace(value: T): T;
}

export function createMutable<T>(initial: T): Mutable<T> {
  let current = initial;
  // Boxed, so a T that is a function is never taken for an updater. ownedWrite: a Mutable could be set anywhere.
  const [read, write] = createSignal<{ readonly value: T }>({ value: initial }, { ownedWrite: true });
  const set = (value: T): void => {
    current = value;
    write({ value });
  };
  return {
    get: () => current,
    signal: () => read().value,
    set,
    update: (change) => {
      set(change(current));
      return current;
    },
    setNeq: (value) => {
      if (value !== current) set(value);
    },
    replace: (value) => {
      const previous = current;
      set(value);
      return previous;
    },
  };
}
