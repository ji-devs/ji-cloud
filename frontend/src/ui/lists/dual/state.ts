// The two-column word list: its rows, whether example text shows, and the pairs the "Generate" button takes.
//
// Owns: components/src/lists/dual/{state,callbacks,strings}.rs.
// Consumers: ui/lists/dual/{dual-list.tsx,actions.ts}; the cards editor's step 1 creates it.
// Cases: lists.test.ts.
import { createMutable, type Mutable } from "../../../lib/mutable";
import type { ListError } from "../list-error-tooltip";
import type { ListSide } from "../sidebar-widget-dual-list-column";
import { trim } from "../../../lib/trim";

export const STR_DONE = "Generate";
export const STR_CLEAR = "Clear";
export const STR_NUM_WORDS = "We recommend at least 2 pairs to create a memory game. Add more words to your list.";

export type { ListSide as ColumnSide };

export interface DualListOptions {
  /** Number of rows to show. */
  readonly maxRows: number;
  /** Number of text rows within a cell. */
  readonly cellRows: number;
  /** Minimum number of valid entries required. */
  readonly minValid: number;
  /** The longest text an uploaded file can give a cell, in characters. */
  readonly charLimit: number;
  /** Cells hold sentences, which can have commas and dashes in them. */
  readonly hasSentences: boolean;
}

export interface DualListCallbacks {
  /** Applied to each cell's text as it is typed. */
  readonly constrain: (text: string) => string;
  readonly setTooltipError: (tooltip: ListError | null) => void;
  readonly replaceList: (list: [string, string][]) => void;
  /** The example text of a cell, shown until a cell gets the focus. */
  readonly getPlaceholder: (row: number, column: number) => string | undefined;
  readonly getHeader: (side: ListSide) => string;
}

export interface DualListState {
  readonly left: readonly Mutable<string>[];
  readonly right: readonly Mutable<string>[];
  readonly isPlaceholder: Mutable<boolean>;
  /** The third cell of the right column: the error tooltip points at it. */
  errorElement: HTMLElement | null;
  readonly callbacks: DualListCallbacks;
  readonly opts: DualListOptions;
  readonly confirmClear: Mutable<boolean>;
}

export function createDualListState(opts: DualListOptions, callbacks: DualListCallbacks): DualListState {
  const column = (): Mutable<string>[] => Array.from({ length: opts.maxRows }, () => createMutable(""));
  return {
    left: column(),
    right: column(),
    isPlaceholder: createMutable(true),
    errorElement: null,
    callbacks,
    opts,
    confirmClear: createMutable(false),
  };
}

/**
 * The rows with text, trimmed, or null: a row with text on one side only makes the whole list invalid (so that a
 * forgotten cell is not silently dropped), and so does a count outside minValid..maxRows (state.rs:118-166).
 */
export function filteredList(
  left: readonly string[],
  right: readonly string[],
  opts: Pick<DualListOptions, "minValid" | "maxRows">,
): [string, string][] | null {
  const rows: [string, string][] = [];
  for (let row = 0; row < Math.min(left.length, right.length); row++) {
    const pair: [string, string] = [trim(left[row] ?? ""), trim(right[row] ?? "")];
    if (pair[0] === "" && pair[1] === "") continue;
    if (pair[0] === "" || pair[1] === "") return null;
    rows.push(pair);
  }
  return rows.length >= opts.minValid && rows.length <= opts.maxRows ? rows : null;
}

export function deriveDualList(state: DualListState): [string, string][] | null {
  return filteredList(
    state.left.map((value) => value.get()),
    state.right.map((value) => value.get()),
    state.opts,
  );
}

/** is_valid_signal (state.rs:89): tracks every cell. */
export function isDualListValid(state: DualListState): boolean {
  const left = state.left.map((value) => value.signal());
  const right = state.right.map((value) => value.signal());
  return filteredList(left, right, state.opts) !== null;
}

export function clearDualList(state: DualListState): void {
  for (const value of state.left) value.set("");
  for (const value of state.right) value.set("");
  state.isPlaceholder.setNeq(true);
}
