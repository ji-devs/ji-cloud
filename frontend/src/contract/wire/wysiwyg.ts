// The WysiwygValue JSON stored in the `value` of every design text sticker (shared/rust Text.value, a string).
//
// Owns: the shape the old text editor wrote (frontend/elements/src/core/wysiwyg/wysiwyg-types.ts:7-11 and
// slate-wysiwyg-react/EditorBackbone.ts:23-37, serialized by JSON.stringify in wysiwyg-base.ts:94-96), the strings
// the Rust code builds itself (shared/rust Text::value_from_str, design.rs:119-124; find_answer.rs:45-48;
// find-answer/edit sidebar/step_3/dom.rs:195-198), and the readers' rules (wysiwyg-base.ts:89-93,
// wysiwyg-output-renderer.ts:65-82, extract-text.ts:5-13).
// External contract: saved module JSON; every stored text sticker must keep reading and writing these bytes.
// Consumers: module/systems/text (editor and renderer), find-answer, the classroom text extraction.
// Cases: none of its own (the consuming slices add them); wysiwyg.test.ts checks the goldens of fixtures/wysiwyg.json.
//
// What the editor writes (fixtures/wysiwyg.json, captured from the shipped Lit + Slate bundle):
//   - key order is insertion order: version, content, then boxColor when set; in a leaf, text, element, then each
//     mark in the order it was first applied; JSON.stringify keeps it, so a value round-trips byte for byte;
//   - a control set to the theme default for the element (or to false, or to no colour) removes its key instead of
//     storing it; `element` is always stored; `align` lives on the element, `boxColor` on the root, the rest on leaves;
//   - there is no direction key: the editor never sends ControlsChange::Direction and the renderer uses dir="auto";
//   - Legacy behavior: frontend/elements/src/core/wysiwyg/wysiwyg-base.ts:194-200 (PB-Q-text-02): setting `element`
//     throws after clearing font, weight, align, fontSize, color and highlightColor, so italic and underline survive
//     an element change (the Rust caller ignores the throw, text_editor/state.rs:156).

import { rethrowIfCrash } from "../crash.ts";

/** WysiwygValueVersion: the only version ever written. */
export type WysiwygVersion = "0.1.0";

/** ElementType (wysiwyg-types.ts:22-27). */
export type WysiwygElementType = "H1" | "H2" | "P1" | "P2";

/** Align (wysiwyg-types.ts:29-33). "Left" is the default and is not stored by the editor. */
export type WysiwygAlign = "Left" | "Center" | "Right";

/** EditorText (EditorBackbone.ts:27-37): one run of text with its marks. */
export type WysiwygLeaf = {
  text?: string;
  underline?: boolean;
  italic?: boolean;
  /** "#RRGGBBAA", uppercase (utils/src/colors.rs:17-22). */
  color?: string;
  highlightColor?: string;
  fontSize?: number;
  weight?: number;
  /** CSS font-family list, e.g. "\"Shesek FM Regular\", \"Architects Daughter - Regular\"" (font_css_converter.rs:9-20). */
  font?: string;
  element?: WysiwygElementType;
};

/** EditorElement (EditorBackbone.ts:23-26): one paragraph. */
export type WysiwygElement = { children: WysiwygLeaf[]; align?: WysiwygAlign };

/** WysiwygValue (wysiwyg-types.ts:7-11). */
export type WysiwygValue = { version: WysiwygVersion; content: WysiwygElement[]; boxColor?: string };

// Legacy behavior: shared/rust/src/domain/module/body/_groups/design.rs:120 (PB-Q-shared-board-513): the text is
// inserted without escaping, so a quote or backslash yields invalid JSON; the old callers only pass constants
// ("Shalom שָׁלוֹם", "Your question box", "Questions appear here / שאלות מופיעות כאן").
/** The string Text::value_from_str (element "H1") and the find-answer question fields (element "P2") build with format!. */
export function wysiwygValueFromStr(text: string, element: WysiwygElementType): string {
  return `{"version":"0.1.0","content":[{"children":[{"text":"${text}","element":"${element}"}]}]}`;
}

/** The editor's empty value (wysiwyg-base.ts:67-84); the Rust text editor always sets elementDefault to "H1". */
export function createWysiwygValue(text: string, elementDefault?: WysiwygElementType): WysiwygValue {
  const leaf: WysiwygLeaf = { text };
  if (elementDefault !== undefined) leaf.element = elementDefault;
  return { version: "0.1.0", content: [{ children: [leaf] }] };
}

/** The output renderer's empty value (wysiwyg-output-renderer.ts:26-31). */
export function emptyRendererValue(): WysiwygValue {
  return { version: "0.1.0", content: [] };
}

/** A stored string the old readers could not use: invalid JSON, or a structure they failed on when reading it. */
export class WysiwygValueError extends Error {
  override readonly name = "WysiwygValueError";
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * What the Slate editor accepts as a value: `content` an array of objects with a `children` array of objects
 * whose `text`, when present, is a string. Nothing else is checked (unknown keys are kept); a value that fails
 * here is one the Slate editor refuses ("initialValue is invalid"). The renderer and the classroom extraction read more: see
 * readLeafTexts.
 */
export function isWysiwygValue(value: unknown): value is WysiwygValue {
  if (!isRecord(value)) return false;
  const content = value["content"];
  if (!Array.isArray(content)) return false;
  return content.every((element: unknown) => {
    if (!isRecord(element)) return false;
    const children = element["children"];
    return Array.isArray(children) && children.every((leaf: unknown) => isRecord(leaf) && (leaf["text"] === undefined || typeof leaf["text"] === "string"));
  });
}

function parseJson(stored: string): unknown {
  try {
    return JSON.parse(stored);
  } catch (e) {
    rethrowIfCrash(e);
    throw new WysiwygValueError("not JSON");
  }
}

function parseStored(stored: string): WysiwygValue {
  const parsed = parseJson(stored);
  if (!isWysiwygValue(parsed)) throw new WysiwygValueError("not a WysiwygValue the old editor accepted");
  return parsed;
}

/**
 * The leaf texts as the old renderer and the classroom extraction walked them (wysiwyg-output-renderer.ts:70-81,
 * extract-text.ts:5-13): one array per paragraph of each leaf's `text`, whatever its JSON type. They threw only
 * when `content` or a paragraph's `children` was not an array, or a paragraph or leaf was null (reading `.text` or
 * `.children` of null); a leaf that is a number or a string has no text. The renderer iterates `children` with
 * for...of, so a string there gives no leaves; the extraction calls .map and throws.
 */
function readLeafTexts(stored: string, stringChildren: "no-leaves" | "throw"): unknown[][] {
  const parsed = parseJson(stored);
  const content: unknown = isRecord(parsed) ? parsed["content"] : undefined;
  if (!Array.isArray(content)) throw new WysiwygValueError("content is not an array");
  return content.map((element: unknown) => {
    const children: unknown = typeof element === "object" && element !== null ? Reflect.get(element, "children") : undefined;
    if (typeof children === "string" && stringChildren === "no-leaves") return [];
    if (!Array.isArray(children)) throw new WysiwygValueError("children is not an array");
    return children.map((leaf: unknown) => {
      if (leaf === null || leaf === undefined) throw new WysiwygValueError("a leaf is null");
      return typeof leaf === "object" ? Reflect.get(leaf, "text") : undefined;
    });
  });
}

/** JavaScript's Array.prototype.join conversion of one element: null and undefined are "", anything else String(). */
const joined = (value: unknown): string => (value === null || value === undefined ? "" : String(value));

/**
 * How both elements read a stored string: "" gives their own empty value (the editor's carries elementDefault),
 * anything else is parsed; invalid JSON or an unreadable structure throws WysiwygValueError, where the old
 * elements threw. Unknown keys are kept.
 */
export function parseWysiwygValue(stored: string, emptyValue: () => WysiwygValue): WysiwygValue {
  if (!stored) return emptyValue();
  return parseStored(stored);
}

/** How the editor writes a value (wysiwyg-base.ts:94-96). */
export function stringifyWysiwygValue(value: WysiwygValue): string {
  return JSON.stringify(value);
}

/**
 * The output renderer's textValue for a stored string (wysiwyg-output-renderer.ts:65-81): every truthy leaf text,
 * joined with nothing, so a number 5 reads "5", true reads "true", and 0, false, "" and null are skipped. "" is the
 * renderer's empty value.
 */
export function wysiwygRendererText(stored: string): string {
  if (!stored) return "";
  return readLeafTexts(stored, "no-leaves")
    .flatMap((texts) => texts.filter((text) => Boolean(text)))
    .map(joined)
    .join("");
}

/**
 * window.extract_wysiwyg_text of the classroom bundle (extract-text.ts:5-13): `text ?? ""` per leaf, leaves joined
 * with "", paragraphs with " "; so 5 reads "5", false reads "false", null reads "".
 */
export function extractWysiwygText(stored: string): string {
  return readLeafTexts(stored, "throw")
    .map((texts) => texts.map((text) => joined(text ?? "")).join(""))
    .join(" ");
}
