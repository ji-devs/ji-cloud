// The one-column word list: its rows, whether example text shows, and the list the "Generate" button takes.
//
// Owns: components/src/lists/single/{state,callbacks,strings}.rs.
// Consumers: ui/lists/single/{single-list.tsx,actions.ts}; the cards editor's step 1 creates it.
// Cases: lists.test.ts.
import { createMutable, type Mutable } from "../../../lib/mutable";
import type { ListError } from "../list-error-tooltip";
import { trim } from "../../../lib/trim";

export const STR_DONE = "Generate";
export const STR_CLEAR = "Clear";
export const STR_NUM_WORDS = "We recommend at least 2 pairs to create a memory game. Add more words to your list.";

export interface SingleListOptions {
  /** Number of rows to show. */
  readonly maxRows: number;
  /** Minimum number of valid entries required. */
  readonly minValid: number;
  /** The longest word an uploaded file can give, in characters. */
  readonly charLimit: number;
}

export interface SingleListCallbacks {
  /** Applied to each row's text as it is typed. */
  readonly constrain: (text: string) => string;
  readonly setTooltipError: (tooltip: ListError | null) => void;
  readonly replaceList: (list: string[]) => void;
  /** The example text of a row, shown until a row gets the focus. */
  readonly getPlaceholder: (index: number) => string | undefined;
}

export interface SingleListState {
  readonly list: readonly Mutable<string>[];
  readonly isPlaceholder: Mutable<boolean>;
  /** The third row: the error tooltip points at it. */
  errorElement: HTMLElement | null;
  readonly callbacks: SingleListCallbacks;
  readonly opts: SingleListOptions;
  readonly confirmClear: Mutable<boolean>;
}

export function createSingleListState(opts: SingleListOptions, callbacks: SingleListCallbacks): SingleListState {
  return {
    list: Array.from({ length: opts.maxRows }, () => createMutable("")),
    isPlaceholder: createMutable(true),
    errorElement: null,
    callbacks,
    opts,
    confirmClear: createMutable(false),
  };
}

function hasText(value: string): boolean {
  return trim(value) !== "";
}

/**
 * The rows with text, or null when there are fewer than `minValid`.
 * Legacy behavior: components/src/lists/single/state.rs:58-72 (PB-Q-memory-10): a word keeps its leading and trailing
 * spaces; the two-column list trims them.
 */
export function deriveSingleList(state: SingleListState): string[] | null {
  const list = state.list.map((value) => value.get()).filter(hasText);
  return list.length < state.opts.minValid ? null : list;
}

/** is_valid_signal (state.rs:74): tracks every row. */
export function isSingleListValid(state: SingleListState): boolean {
  return state.list.map((value) => value.signal()).filter(hasText).length >= state.opts.minValid;
}

export function clearSingleList(state: SingleListState): void {
  for (const value of state.list) value.set("");
  state.isPlaceholder.setNeq(true);
}
