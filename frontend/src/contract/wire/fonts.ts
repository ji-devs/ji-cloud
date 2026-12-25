// The font configuration file frontend/config/fonts.json, which the Rust, Lit and Solid sources all read.
//
// Owns: the JSON shape of one font and of the whole file, and the reader the Rust side applies to it
// (frontend/apps/crates/utils/src/fonts.rs:10-24: serde into `HashMap<String, FontInfo>`, `range` optional,
// unknown keys ignored). The Lit side imported the same file unchecked (frontend/elements/src/_themes/themes.ts:12-28).
// External contract: frontend/config/fonts.json stays where it is; each key is a CSS font-family name the themes and
// stored text use, and `file` is a path under the media host's ui/fonts/.
// Consumers: lib/themes (font loading, the text editor's font menu). Cases: none of its own; fonts.test.ts reads the
// real file.
import { rethrowIfCrash } from "../crash.ts";

/** FontInfo (fonts.rs:19-24). */
export type FontConfig = {
  /** Path under <media>/ui/fonts/. */
  file: string;
  /** The CSS format() hint: "woff2" or "truetype" in the file today. */
  format: string;
  /** A CSS unicode-range; absent (or "") means the whole range. */
  range?: string;
};

/** fonts.json: CSS font-family name to font (fonts.rs:17). */
export type FontConfigs = Record<string, FontConfig>;

/** The file does not read as Rust's Fonts; the Rust reader crashes through expect_ji("Invalid Fonts") (fonts.rs:10-12). */
export class FontConfigError extends Error {
  override readonly name = "FontConfigError";
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function readFont(value: unknown, where: string): FontConfig {
  if (!isRecord(value)) throw new FontConfigError(`${where}: not an object`);
  const str = (key: string): string => {
    if (!Object.hasOwn(value, key)) throw new FontConfigError(`${where}: missing field \`${key}\``);
    const text = value[key];
    if (typeof text !== "string") throw new FontConfigError(`${where}.${key}: not a string`);
    return text;
  };
  const font: FontConfig = { file: str("file"), format: str("format") };
  // Option<String>: absent and null are None; the file never writes null, so only absent is kept as absent.
  if (Object.hasOwn(value, "range") && value["range"] !== null) font.range = str("range");
  return font;
}

/** Reads fonts.json as serde reads it; throws FontConfigError where serde fails. */
export function decodeFontConfigs(json: unknown): FontConfigs {
  if (!isRecord(json)) throw new FontConfigError("fonts: not an object");
  const out: FontConfigs = {};
  for (const [key, value] of Object.entries(json)) out[key] = readFont(value, `fonts.${key}`);
  return out;
}

/** Like decodeFontConfigs, as a result (for callers that reproduce expect_ji, fonts.rs:12). */
export function tryDecodeFontConfigs(json: unknown): { ok: true; value: FontConfigs } | { ok: false; error: FontConfigError } {
  try {
    return { ok: true, value: decodeFontConfigs(json) };
  } catch (e) {
    rethrowIfCrash(e);
    if (e instanceof FontConfigError) return { ok: false, error: e };
    throw e;
  }
}
