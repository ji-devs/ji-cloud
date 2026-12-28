// Reading a teacher's word list from a file, and what the word lists say about it.
//
// Owns: components/src/lists/upload/{mod,strings}.rs without the button (./upload-button.tsx).
// Consumers: ui/lists/single/actions.ts, ui/lists/dual/actions.ts.
// Cases: upload.test.ts.
import { rethrowIfCrash } from "../../../lib/crash";
import { limitText } from "../../../lib/text";
import { trim, trimEnd } from "../../../lib/trim";
import { decode } from "./parse";

const STR_WRONG_TYPE = "We can't read this file. Save your list as .txt or .csv and try again.";
const STR_TOO_LARGE = "This file is too big to be a word list.";
export const STR_NO_WORDS = "We couldn't find any new words in this file.";
export const STR_EXTRA_ITEMS = "We used the first 2 words of each line.";

/** `kind` is what a row holds. */
export function leftOutMessage(leftOut: number, max: number, kind: "word" | "pair"): string {
  return `Only ${max} ${kind}s fit. ${leftOut === 1 ? `1 ${kind} was` : `${leftOut} ${kind}s were`} left out.`;
}

export function shortenedMessage(count: number): string {
  return `${count} long ${count === 1 ? "word was" : "words were"} shortened.`;
}

export function incompleteMessage(count: number): string {
  return `${count} ${count === 1 ? "line needs" : "lines need"} a second word.`;
}

/** Word lists are tiny, anything bigger than this is not one (upload/mod.rs:24-25). */
const MAX_FILE_BYTES = 1024 * 1024;

export type ListFile =
  | {
      readonly ok: true;
      readonly text: string;
      /** Saved from a spreadsheet, so commas separate columns. */
      readonly isCsv: boolean;
    }
  | { readonly ok: false; readonly message: string };

/** Reads a text file; the failure is a message for the teacher. */
export async function readFile(file: File): Promise<ListFile> {
  const name = file.name.toLowerCase();
  const isCsv = name.endsWith(".csv");
  if (!isCsv && !name.endsWith(".txt") && !name.endsWith(".tsv")) return { ok: false, message: STR_WRONG_TYPE };
  if (file.size > MAX_FILE_BYTES) return { ok: false, message: STR_TOO_LARGE };
  let buffer: ArrayBuffer;
  try {
    buffer = await file.arrayBuffer();
  } catch (error) {
    rethrowIfCrash(error);
    return { ok: false, message: STR_WRONG_TYPE };
  }
  const text = decode(new Uint8Array(buffer), decodeHebrewWindows);
  return text === null ? { ok: false, message: STR_WRONG_TYPE } : { ok: true, text, isCsv };
}

/** Older Windows programs in Israel save text as windows-1255. */
function decodeHebrewWindows(bytes: Uint8Array): string {
  return new TextDecoder("windows-1255").decode(bytes);
}

/**
 * The text of a paste that holds more than one row or column, which fills the list; null for a word that goes into one
 * field. With `tabsOnly` only the columns of a spreadsheet count.
 */
export function pastedList(event: ClipboardEvent, tabsOnly = false): string | null {
  const text = event.clipboardData?.getData("text/plain") ?? "";
  // A cell copied from a spreadsheet ends in a line break.
  if (!(tabsOnly ? /\t/ : /[\t\n\r]/).test(trim(text))) return null;
  event.preventDefault();
  return text;
}

/** The word cut to `charLimit`, without a space at the cut. A word that fits stays as it is. */
export function shorten(word: string, charLimit: number): { readonly text: string; readonly isShortened: boolean } {
  const limited = limitText(charLimit, word);
  return limited === word ? { text: word, isShortened: false } : { text: trimEnd(limited), isShortened: true };
}

/** The messages that apply, in one line, or null. */
export function joinMessages(messages: readonly (string | false)[]): string | null {
  return messages.filter((message) => message !== false).join(" ") || null;
}
