// Filling the one-column word list from a file or a paste.
//
// Owns: components/src/lists/single/actions.rs.
// Consumers: ui/lists/single/single-list.tsx.
// Cases: ../lists.test.tsx, ../upload/upload.test.ts.
import { unwrapJi } from "../../../lib/crash";
import { trim } from "../../../lib/trim";
import { parseWords } from "../upload/parse";
import { joinMessages, leftOutMessage, pastedList, readFile, shorten, shortenedMessage, STR_NO_WORDS } from "../upload/upload";
import type { SingleListState } from "./state";

/** Adds the words in the file to the list, and opens the tooltip when there is something to say about it. */
export async function uploadFile(state: SingleListState, file: File): Promise<void> {
  state.callbacks.setTooltipError(null);
  const read = await readFile(file);
  const message = read.ok ? addWords(state, parseWords(read.text)) : read.message;
  tell(state, message);
}

function tell(state: SingleListState, message: string | null): void {
  const { setTooltipError } = state.callbacks;
  if (message !== null) setTooltipError({ target: unwrapJi(state.errorElement), body: message, onClose: () => setTooltipError(null) });
}

/** A pasted list fills the empty rows; a single word goes into the field as usual. */
export function pasteWords(state: SingleListState, event: ClipboardEvent): void {
  const text = pastedList(event);
  if (text === null) return;
  state.callbacks.setTooltipError(null);
  tell(state, addWords(state, parseWords(text)));
}

/**
 * Fills the empty rows and keeps what the teacher typed. Gives a message if there is something to know, or null.
 */
export function addWords(state: SingleListState, words: readonly string[]): string | null {
  const empty = state.list.filter((row) => trim(row.get()) === "");
  const typed = new Set(state.list.map((row) => trim(row.get())));
  const added = words.filter((word) => !typed.has(trim(shorten(word, state.opts.charLimit).text)));
  if (added.length === 0) return STR_NO_WORDS;

  let shortened = 0;
  empty.forEach((row, at) => {
    const word = added[at];
    if (word === undefined) return;
    const { text, isShortened } = shorten(word, state.opts.charLimit);
    if (isShortened) shortened += 1;
    row.set(text);
  });
  state.isPlaceholder.setNeq(false);

  const leftOut = added.length - empty.length;
  return joinMessages([leftOut > 0 && leftOutMessage(leftOut, state.opts.maxRows, "word"), shortened > 0 && shortenedMessage(shortened)]);
}
