// Filling the two-column word list from a file or a paste.
//
// Owns: components/src/lists/dual/actions.rs.
// Consumers: ui/lists/dual/dual-list.tsx.
// Cases: ../lists.test.tsx, ../upload/upload.test.ts.
import { unwrapJi } from "../../../lib/crash";
import type { Mutable } from "../../../lib/mutable";
import { trim } from "../../../lib/trim";
import { parseColumn, parsePairs, type Pairs } from "../upload/parse";
import { incompleteMessage, joinMessages, leftOutMessage, pastedList, readFile, shorten, shortenedMessage, STR_EXTRA_ITEMS, STR_NO_WORDS } from "../upload/upload";
import type { ColumnSide, DualListState } from "./state";

/** Adds the pairs in the file to the list, and opens the tooltip when there is something to say about it. */
export async function uploadFile(state: DualListState, file: File): Promise<void> {
  state.callbacks.setTooltipError(null);
  const read = await readFile(file);
  const message = read.ok ? addPairs(state, parsePairs(read.text, state.opts.hasSentences && !read.isCsv)) : read.message;
  tell(state, message);
}

function tell(state: DualListState, message: string | null): void {
  const { setTooltipError } = state.callbacks;
  if (message !== null) setTooltipError({ target: unwrapJi(state.errorElement), body: message, onClose: () => setTooltipError(null) });
}

/**
 * A pasted list fills the empty rows; a single word goes into the field as usual. A list with one word per line fills the
 * empty fields of the pasted column, from that row on. A sentence, such as a riddle, can have lines of its own.
 */
export function pasteList(state: DualListState, event: ClipboardEvent, side: ColumnSide, row: number): void {
  const text = pastedList(event, state.opts.hasSentences);
  if (text === null) return;
  state.callbacks.setTooltipError(null);
  const parsed = parsePairs(text, state.opts.hasSentences);
  const isColumn = parsed.pairs.every(([, right]) => right === "");
  tell(state, isColumn ? addColumn(state[side].slice(row), parseColumn(text), state) : addPairs(state, parsed));
}

function addColumn(cells: readonly Mutable<string>[], words: readonly string[], state: DualListState): string | null {
  if (words.length === 0) return STR_NO_WORDS;
  const empty = cells.filter((cell) => trim(cell.get()) === "");
  let shortened = 0;
  empty.forEach((cell, at) => {
    const word = words[at];
    if (word === undefined) return;
    const { text, isShortened } = shorten(word, state.opts.charLimit);
    if (isShortened) shortened += 1;
    cell.set(text);
  });
  state.isPlaceholder.setNeq(false);
  const leftOut = words.length - empty.length;
  return joinMessages([leftOut > 0 && leftOutMessage(leftOut, state.opts.maxRows, "word"), shortened > 0 && shortenedMessage(shortened)]);
}

/** Fills the empty rows and keeps what the teacher typed. Gives a message if there is something to know, or null. */
export function addPairs(state: DualListState, { pairs, hadExtra }: Pairs): string | null {
  const rows = state.left.flatMap((left, at) => {
    const right = state.right[at];
    return right === undefined ? [] : [{ left, right, typed: [trim(left.get()), trim(right.get())] }];
  });
  // A row with text on one side only is a row in use.
  const empty = rows.filter(({ typed }) => typed[0] === "" && typed[1] === "");
  const added = pairs.filter(([left, right]) => !rows.some(({ typed }) => typed[0] === left && typed[1] === right));
  if (added.length === 0) return STR_NO_WORDS;

  let shortened = 0;
  let incomplete = 0;
  empty.forEach((row, at) => {
    const pair = added[at];
    if (pair === undefined) return;
    if (pair[0] === "" || pair[1] === "") incomplete += 1;
    const [left, right] = [shorten(pair[0], state.opts.charLimit), shorten(pair[1], state.opts.charLimit)];
    shortened += Number(left.isShortened) + Number(right.isShortened);
    row.left.set(left.text);
    row.right.set(right.text);
  });
  state.isPlaceholder.setNeq(false);

  const leftOut = added.length - empty.length;
  return joinMessages([
    leftOut > 0 && leftOutMessage(leftOut, state.opts.maxRows, "pair"),
    incomplete > 0 && incompleteMessage(incomplete),
    hadExtra && STR_EXTRA_ITEMS,
    shortened > 0 && shortenedMessage(shortened),
  ]);
}
