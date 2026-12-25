// Filling the two-column word list from a file.
//
// Owns: components/src/lists/dual/actions.rs.
// Consumers: ui/lists/dual/dual-list.tsx.
// Cases: ../lists.test.tsx, ../upload/upload.test.ts.
import { unwrapJi } from "../../../lib/crash";
import { trim } from "../../../lib/trim";
import { parsePairs, type Pairs } from "../upload/parse";
import { incompleteMessage, joinMessages, leftOutMessage, readFile, shorten, shortenedMessage, STR_EXTRA_ITEMS, STR_NO_WORDS } from "../upload/upload";
import type { DualListState } from "./state";

/** Adds the pairs in the file to the list, and opens the tooltip when there is something to say about it. */
export async function uploadFile(state: DualListState, file: File): Promise<void> {
  const { setTooltipError } = state.callbacks;
  setTooltipError(null);
  const read = await readFile(file);
  const message = read.ok ? addPairs(state, parsePairs(read.text, state.opts.hasSentences && !read.isCsv)) : read.message;
  if (message === null) return;
  setTooltipError({ target: unwrapJi(state.errorElement), body: message, onClose: () => setTooltipError(null) });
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
