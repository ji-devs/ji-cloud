// The theme configuration file frontend/config/themes.json, which the Rust, Lit and Solid sources all read.
//
// Owns: the JSON shape of one theme and of the whole file, and the reader the Rust side applies to it
// (frontend/apps/crates/utils/src/themes.rs:81-188: serde with `deserialize_with = hex_to_rgba8` on `colors`,
// `#[serde(default)]` on `premium`, unknown keys ignored). The Lit side imported the same file without checking it
// (frontend/elements/src/_themes/themes.ts:11-68), so the TS types here are the file's shape as written.
// External contract: frontend/config/themes.json stays where it is and keeps this shape; the theme ids (its keys)
// are the strum kebab-case names of shared/rust ThemeId and appear in CSS custom-property names and media paths.
// Consumers: lib/themes (lookups, CSS variables, fonts). Cases: none of its own; themes.test.ts reads the real file.
//
// Not reproduced (JSON.parse hides the difference): serde_json also refused an index written as 1.0 or 1e0 and a
// repeated key. The file has neither.
import { rethrowIfCrash } from "../crash.ts";

/** A mapping into `fontFamilies` (themes.rs:144 FontFamilyMapping). */
export type ThemeFontFamilyIndex = number;
/** A mapping into `colors` (themes.rs:145 ColorMapping). */
export type ThemeColorIndex = number;

/** TextEditorVariant (themes.rs:118-126). `fontSize` is a plain number the consumer gives a unit (rem). */
export type ThemeTextEditorVariant = {
  fontFamily: ThemeFontFamilyIndex;
  fontSize: number;
  fontColor: ThemeColorIndex;
};

/** TextEditor (themes.rs:108-116). `fontList` holds extra CSS font-family lists for the editor's font menu. */
export type ThemeTextEditor = {
  h1: ThemeTextEditorVariant;
  h2: ThemeTextEditorVariant;
  p1: ThemeTextEditorVariant;
  p2: ThemeTextEditorVariant;
  fontList: string[];
};

/** Cards (themes.rs:128-142). */
export type ThemeCards = {
  fontColor: ThemeColorIndex;
  borderColor: ThemeColorIndex;
  fillColor: ThemeColorIndex;
  fontFamily: ThemeFontFamilyIndex;
  fontFamilyLetteringLeft: ThemeFontFamilyIndex;
  fontFamilyLetteringRight: ThemeFontFamilyIndex;
};

/** One entry of themes.json (themes.rs:81-101). `premium` is absent for free themes. */
export type ThemeConfig = {
  id: string;
  premium?: boolean;
  label: { en: string };
  /** CSS font-family lists, quoted as written ("'Alef-Regular'"). */
  fontFamilies: string[];
  /** "#RRGGBB" strings. */
  colors: string[];
  textEditor: ThemeTextEditor;
  cards: ThemeCards;
};

/** themes.json: theme id (strum kebab-case ThemeId) to theme (themes.rs:71). */
export type ThemeConfigs = Record<string, ThemeConfig>;

/** The file does not read as Rust's Themes; the Rust reader crashes through expect_ji("Invalid Themes") (themes.rs:12-14). */
export class ThemeConfigError extends Error {
  override readonly name = "ThemeConfigError";
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function field(record: Record<string, unknown>, key: string, where: string): unknown {
  if (!Object.hasOwn(record, key)) throw new ThemeConfigError(`${where}: missing field \`${key}\``);
  return record[key];
}

function readRecord(value: unknown, where: string): Record<string, unknown> {
  if (!isRecord(value)) throw new ThemeConfigError(`${where}: not an object`);
  return value;
}

function readString(value: unknown, where: string): string {
  if (typeof value !== "string") throw new ThemeConfigError(`${where}: not a string`);
  return value;
}

function readStrings(value: unknown, where: string): string[] {
  if (!Array.isArray(value)) throw new ThemeConfigError(`${where}: not an array`);
  return value.map((item, i) => readString(item, `${where}[${i}]`));
}

/** usize: a non-negative integer. */
function readIndex(value: unknown, where: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new ThemeConfigError(`${where}: not a usize`);
  }
  return value;
}

function readNumber(value: unknown, where: string): number {
  if (typeof value !== "number") throw new ThemeConfigError(`${where}: not a number`);
  return value;
}

/**
 * hex_to_rgba8 for one entry (themes.rs:172-180): every leading "#" removed, then `u32::from_str_radix(_, 16)`
 * (an optional "+", at least one hex digit, at most u32::MAX); the low 24 bits are the colour, alpha is 255.
 */
export function parseThemeColor(text: string): { r: number; g: number; b: number; a: number } {
  const digits = text.replace(/^#*/, "");
  const match = /^\+?([0-9a-fA-F]+)$/.exec(digits);
  const value = match?.[1] === undefined ? Number.NaN : Number.parseInt(match[1], 16);
  if (!Number.isFinite(value) || value > 0xffffffff) throw new ThemeConfigError(`invalid color [${digits}]!`);
  return { r: (value >> 16) & 0xff, g: (value >> 8) & 0xff, b: value & 0xff, a: 255 };
}

function readVariant(value: unknown, where: string): ThemeTextEditorVariant {
  const record = readRecord(value, where);
  return {
    fontFamily: readIndex(field(record, "fontFamily", where), `${where}.fontFamily`),
    fontSize: readNumber(field(record, "fontSize", where), `${where}.fontSize`),
    fontColor: readIndex(field(record, "fontColor", where), `${where}.fontColor`),
  };
}

function readTheme(value: unknown, where: string): ThemeConfig {
  const record = readRecord(value, where);
  const label = readRecord(field(record, "label", where), `${where}.label`);
  const colors = readStrings(field(record, "colors", where), `${where}.colors`);
  for (const color of colors) parseThemeColor(color);
  const editorWhere = `${where}.textEditor`;
  const editor = readRecord(field(record, "textEditor", where), editorWhere);
  const cardsWhere = `${where}.cards`;
  const cards = readRecord(field(record, "cards", where), cardsWhere);
  const index = (key: string): number => readIndex(field(cards, key, cardsWhere), `${cardsWhere}.${key}`);
  const theme: ThemeConfig = {
    id: readString(field(record, "id", where), `${where}.id`),
    label: { en: readString(field(label, "en", `${where}.label`), `${where}.label.en`) },
    fontFamilies: readStrings(field(record, "fontFamilies", where), `${where}.fontFamilies`),
    colors,
    textEditor: {
      h1: readVariant(field(editor, "h1", editorWhere), `${editorWhere}.h1`),
      h2: readVariant(field(editor, "h2", editorWhere), `${editorWhere}.h2`),
      p1: readVariant(field(editor, "p1", editorWhere), `${editorWhere}.p1`),
      p2: readVariant(field(editor, "p2", editorWhere), `${editorWhere}.p2`),
      fontList: readStrings(field(editor, "fontList", editorWhere), `${editorWhere}.fontList`),
    },
    cards: {
      fontColor: index("fontColor"),
      borderColor: index("borderColor"),
      fillColor: index("fillColor"),
      fontFamily: index("fontFamily"),
      fontFamilyLetteringLeft: index("fontFamilyLetteringLeft"),
      fontFamilyLetteringRight: index("fontFamilyLetteringRight"),
    },
  };
  // `#[serde(default)] premium: bool`: absent stays absent here, so the value writes back as it was read.
  if (Object.hasOwn(record, "premium")) {
    const premium = record["premium"];
    if (typeof premium !== "boolean") throw new ThemeConfigError(`${where}.premium: not a bool`);
    theme.premium = premium;
  }
  return theme;
}

/**
 * Reads themes.json as serde reads it into `HashMap<String, Theme>`: every theme fully checked, unknown keys dropped.
 * Throws ThemeConfigError where serde fails.
 */
export function decodeThemeConfigs(json: unknown): ThemeConfigs {
  const record = readRecord(json, "themes");
  const out: ThemeConfigs = {};
  for (const [key, value] of Object.entries(record)) out[key] = readTheme(value, `themes.${key}`);
  return out;
}

/** Like decodeThemeConfigs, as a result (for callers that reproduce expect_ji, themes.rs:14). */
export function tryDecodeThemeConfigs(json: unknown): { ok: true; value: ThemeConfigs } | { ok: false; error: ThemeConfigError } {
  try {
    return { ok: true, value: decodeThemeConfigs(json) };
  } catch (e) {
    rethrowIfCrash(e);
    if (e instanceof ThemeConfigError) return { ok: false, error: e };
    throw e;
  }
}
