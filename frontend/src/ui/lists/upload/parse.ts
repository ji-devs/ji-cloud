// The text of a teacher's word list, turned into clean words or pairs of words.
//
// Owns: components/src/lists/upload/parse.rs. White space is Rust's (../trim.ts), not JavaScript's \s.
// Consumers: ./upload.ts (decode), ui/lists/single/actions.ts, ui/lists/dual/actions.ts.
// Cases: parse.test.ts.
import { rethrowIfCrash } from "../../../lib/crash";
import { trimStart } from "../../../lib/trim";

/**
 * Decodes the encodings that text editors and spreadsheets save as; null when the file is not text. `decodeLegacy`
 * takes the files which are not Unicode (old Hebrew Windows files).
 */
export function decode(bytes: Uint8Array, decodeLegacy: (bytes: Uint8Array) => string | null): string | null {
  const text = decodeAny(bytes, decodeLegacy);
  return text === null || text.includes("\0") ? null : text;
}

function decodeAny(bytes: Uint8Array, decodeLegacy: (bytes: Uint8Array) => string | null): string | null {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return decodeStrictly("utf-16le", wholeUnits(bytes.subarray(2)));
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return decodeStrictly("utf-16be", wholeUnits(bytes.subarray(2)));
  const text = decodeStrictly("utf-8", bytes);
  if (text !== null) return text;
  // Word, Excel, images and the like have NUL bytes, text has none.
  return bytes.includes(0) ? null : decodeLegacy(bytes);
}

/** chunks_exact(2): an odd last byte is dropped. */
function wholeUnits(bytes: Uint8Array): Uint8Array {
  return bytes.subarray(0, bytes.length - (bytes.length % 2));
}

/** from_utf8 and from_utf16: null for a malformed sequence. A byte order mark stays in the text. */
function decodeStrictly(label: string, bytes: Uint8Array): string | null {
  try {
    return new TextDecoder(label, { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch (error) {
    rethrowIfCrash(error);
    return null;
  }
}

/** The words: one per line or per item separated by a comma, semicolon or tab, cleaned and without exact duplicates. */
export function parseWords(text: string): string[] {
  const words = splitRows(text, ",;\t").flat().map(cleanWord);
  return [...new Set(words)].filter((word) => word !== "");
}

/** One word per line, cleaned: a column that goes beside another one, so a word that comes twice stays. */
export function parseColumn(text: string): string[] {
  return splitRows(text, "").map(([line = ""]) => cleanWord(line)).filter((word) => word !== "");
}

export interface Pairs {
  /** One side is empty if the line had a single item. */
  readonly pairs: (readonly [string, string])[];
  /** There were lines with more than two items, of which only the first two are used. */
  readonly hadExtra: boolean;
}

/**
 * One pair per line, cleaned and without exact duplicates. Tabs always separate the two sides. The other separators
 * (`,`, `;`, ` - ` and `=`) are also part of normal sentences, so they count only without `tabsOnly`.
 */
export function parsePairs(text: string, tabsOnly: boolean): Pairs {
  const separator = tabsOnly || text.includes("\t") ? "\t" : text.includes(",") ? "," : ";";
  const seen = new Set<string>();
  const pairs: [string, string][] = [];
  let hadExtra = false;
  for (const cells of splitRows(text, separator)) {
    const [first = "", ...others] = cells;
    const row = others.length === 0 && !tabsOnly ? splitSides(first) : cells;
    // A column with row numbers. The first cell may also be blank (all() of nothing).
    if (row.filter(isFilled).length > 2 && /^[0-9]*$/.test(cleanSpaces(row[0] ?? ""))) row.shift();

    const [left = "", right = "", ...rest] = row;
    if (rest.some(isFilled)) hadExtra = true;
    const pair: [string, string] = [cleanWord(left), cleanSpaces(right)];
    const key = JSON.stringify(pair);
    if ((pair[0] === "" && pair[1] === "") || seen.has(key)) continue;
    seen.add(key);
    pairs.push(pair);
  }
  return { pairs, hadExtra };
}

function isFilled(item: string): boolean {
  return cleanSpaces(item) !== "";
}

const SIDE_SEPARATORS = [" - ", " – ", " — ", "="];

/** The two sides of a line with one item, or the item itself: only the first separator that occurs is tried. */
function splitSides(item: string): string[] {
  // A bullet is not a separator.
  const text = trimStart(item);
  const separator = SIDE_SEPARATORS.find((candidate) => text.includes(candidate));
  if (separator === undefined) return [item];
  const at = text.indexOf(separator);
  const left = text.slice(0, at);
  return trimStart(left) === "" ? [item] : [left, text.slice(at + separator.length)];
}

const NEWLINES = "\n\r\u2028\u2029";

/** The lines, each split into its items. */
function splitRows(text: string, separators: string): string[][] {
  let row: string[] = [];
  const rows = [row];
  const ends = NEWLINES + separators;
  let at = 0;
  for (;;) {
    const { item, end } = takeQuoted(text, at, ends) ?? takePlain(text, at, ends);
    row.push(item);
    if (end >= text.length) return rows;
    if (NEWLINES.includes(text.charAt(end))) rows.push((row = []));
    at = end + 1;
  }
}

interface Item {
  readonly item: string;
  /** Where the item's separator or newline is, or the end of the text. */
  readonly end: number;
}

function takePlain(text: string, start: number, ends: string): Item {
  let end = start;
  while (end < text.length && !ends.includes(text.charAt(end))) end += 1;
  return { item: text.slice(start, end), end };
}

/**
 * An item in quotes, where `""` is an escaped quote. Spreadsheets put them around items with a comma or a quote. A quote
 * anywhere else is part of the word, as in the Hebrew צה"ל; the result is then null.
 */
function takeQuoted(text: string, start: number, ends: string): Item | null {
  let at = start;
  while (text.charAt(at) === " " || text.charAt(at) === "\ufeff") at += 1;
  if (text.charAt(at) !== '"') return null;
  at += 1;
  let item = "";
  for (;;) {
    const quote = text.indexOf('"', at);
    if (quote === -1) return null;
    item += text.slice(at, quote);
    at = quote + 1;
    if (text.charAt(at) !== '"') break;
    item += '"';
    at += 1;
  }
  while (text.charAt(at) === " ") at += 1;
  return at >= text.length || ends.includes(text.charAt(at)) ? { item, end: at } : null;
}

/** Also removes the bullet or number that the item starts with. */
function cleanWord(item: string): string {
  return cleanSpaces(stripListMarker(cleanSpaces(item)));
}

/** Characters that do not show, mostly the direction marks that come along with Hebrew. */
const INVISIBLE = /[\u200b\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff\u00ad]/gu;

function cleanSpaces(item: string): string {
  const visible = item.replace(INVISIBLE, "").replace(/\p{Cc}/gu, " ");
  return visible.split(/\p{White_Space}+/u).filter((word) => word !== "").join(" ");
}

const BULLETS = /^[•◦▪▫●○■□‣·☐\uf0b7\p{White_Space}]+/u;

/** Without a leading bullet or number: `• `, `- `, `1. `, `(2) `, `א. `. */
function stripListMarker(item: string): string {
  const word = item.replace(BULLETS, "");
  // These can also be part of a word, so they are a bullet only before a space.
  if (/^[-*–—](?:\p{White_Space}|$)/u.test(word)) return trimStart(word.slice(1));

  const label = /^\(?([^.)]*)([.)])(.*)$/su.exec(word);
  if (label === null) return word;
  const [, name = "", mark, rest = ""] = label;
  // Decimals such as 3.5 stay.
  const isNumber = /^[0-9]{1,3}$/.test(name) && !/^[0-9]/.test(rest);
  // A Latin letter before a dot is an initial.
  const isLetter = /^(?:\p{White_Space}|$)/u.test(rest) && (/^[א-ת]$/u.test(name) || (mark === ")" && /^[a-z]$/i.test(name)));
  return isNumber || isLetter ? trimStart(rest) : word;
}
