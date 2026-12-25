// The editor's history: a list of raw data snapshots with a cursor, and the save each change starts.
//
// Owns: HistoryState (components/src/module/_common/edit/history/state.rs). Every change of the saved data goes
// through it, so the order of on_save and on_undoredo here is the order of the module's saves.
// Snapshots are copied on the way in and out, as Rust's Clone did: a caller may change what it gets.
// Consumers: entry/state.ts creates it; the header controller, the group bases and the kinds push to it.
// Cases: history/state.test.ts.
import { createMutable } from "../../../../lib/mutable";
import { index } from "../../../../lib/crash";

export interface HistoryState<T> {
  getCurrent(): T;
  /** Reactive. */
  undoable(): boolean;
  /** Reactive. */
  redoable(): boolean;
  undo(): void;
  redo(): void;
  push(value: T): void;
  /** Pushes a copy of the current value after `modify` changed it in place. */
  pushModify(modify: (raw: T) => void): void;
  /** Like pushModify; pushes nothing when `modify` returns undefined. */
  maybePushModify(modify: (raw: T) => T | undefined): void;
  /** Saves a changed copy of the current value without pushing it: Undo skips it, and the next push starts from it. */
  saveCurrentModify(modify: (raw: T) => void): void;
  /** The same without saving: the next save has the change with it. */
  changeCurrent(modify: (raw: T) => void): void;
}

/**
 * HistoryState::new. `onSave` gets every value to save and only reads it; `onUndoRedo` gets the value the cursor moved
 * to. `keep` writes into that value what undo and redo leave as it is.
 */
export function createHistoryState<T>(
  init: T,
  onSave: (value: T) => void,
  onUndoRedo: (value: T) => void,
  keep: (current: T, moved: T) => void = () => undefined,
): HistoryState<T> {
  const history = createMutable<readonly T[]>([structuredClone(init)]);
  const cursor = createMutable(0);

  /** What changed since the last entry without an entry of its own. */
  let unpushed: { readonly value: T } | undefined;

  const getCurrent = (): T => structuredClone(unpushed === undefined ? index(history.get(), cursor.get()) : unpushed.value);

  const push = (value: T): void => {
    // Deletes everything after the cursor.
    const at = cursor.get();
    const entry = structuredClone(value);
    history.set([...history.get().slice(0, at + 1), entry]);
    cursor.set(at + 1);
    unpushed = undefined;
    onSave(entry);
  };

  // Legacy behavior: components/src/module/_common/edit/history/state.rs:59-77 (PB-Q-base-03, PB-Q-shared-board-105): undo and
  // redo save the value they move to, before the page is rebuilt from it.
  const moveTo = (to: number): void => {
    const before = getCurrent();
    cursor.set(to);
    unpushed = undefined;
    const value = getCurrent();
    keep(before, value);
    unpushed = { value };
    onSave(getCurrent());
    onUndoRedo(getCurrent());
  };

  const maybePushModify = (modify: (raw: T) => T | undefined): void => {
    const value = modify(getCurrent());
    if (value !== undefined) push(value);
  };

  const changeCurrent = (modify: (raw: T) => void): void => {
    const value = getCurrent();
    modify(value);
    unpushed = { value };
  };

  return {
    getCurrent,
    undoable: () => cursor.signal() > 0,
    redoable: () => cursor.signal() < history.signal().length - 1,
    undo: () => {
      if (cursor.get() > 0) moveTo(cursor.get() - 1);
    },
    redo: () => {
      if (cursor.get() < history.get().length - 1) moveTo(cursor.get() + 1);
    },
    push,
    pushModify: (modify) =>
      maybePushModify((raw) => {
        modify(raw);
        return raw;
      }),
    maybePushModify,
    saveCurrentModify: (modify) => {
      changeCurrent(modify);
      onSave(getCurrent());
    },
    changeCurrent,
  };
}
