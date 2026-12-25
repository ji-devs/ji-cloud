// The state of the text toolbar's controls and the control changes it sends to the editor.
//
// Owns: components/src/text_editor/{wysiwyg_types,config,font_css_converter}.rs and the control lists of
// elements/src/core/wysiwyg/wysiwyg-types.ts.
// Consumers: ./state.ts, ./text-editor-controls, ./slate.
// Not here: ControlsChange::Direction and enum Direction (wysiwyg_types.rs:13-24,113), which nothing sends or reads
// (PB-Q-text-22). The stored value's shape is the contract's (contract/wire/wysiwyg.ts).
// Cases: types.test.ts.
import type { Result, WysiwygAlign, WysiwygElementType } from "../../../contract/index";
import { panic } from "../../../lib/crash";

/** config.rs:1 */
export const DEFAULT_FONT_FAMILY = "Roboto Slab - Regular";
export const BOLD_WEIGHT = 700;
export const REGULAR_WEIGHT = 400;

/** ElementType::iter() */
export const ELEMENT_TYPES: readonly WysiwygElementType[] = ["H1", "H2", "P1", "P2"];
/** Align::iter() */
export const ALIGNS: readonly WysiwygAlign[] = ["Left", "Center", "Right"];
export const DEFAULT_ELEMENT: WysiwygElementType = "H1";

export interface ControlsState {
  /** Without quotes: "A, B". */
  readonly font: string;
  readonly element: WysiwygElementType;
  readonly weight: number;
  readonly align: WysiwygAlign;
  readonly fontSize: number;
  /** "#RRGGBBAA" */
  readonly color: string | null;
  readonly highlightColor: string | null;
  readonly boxColor: string | null;
  readonly italic: boolean;
  readonly underline: boolean;
}

// Legacy behavior: components/src/text_editor/wysiwyg_types.rs:86-99 (PB-Q-text-32): shown until the first editor reports, and the
// last editor's values stay after it closes.
/** ControlsState::new */
export const INITIAL_CONTROLS: ControlsState = {
  font: DEFAULT_FONT_FAMILY,
  element: DEFAULT_ELEMENT,
  weight: REGULAR_WEIGHT,
  align: "Left",
  fontSize: 16,
  color: null,
  highlightColor: null,
  boxColor: null,
  italic: false,
  underline: false,
};

/** The editor's own control state (wysiwyg-types.ts:35-46): the font is a CSS list, a colour may be absent. */
export interface ControllerState {
  font: string;
  element: WysiwygElementType;
  weight: number;
  align: WysiwygAlign;
  fontSize: number;
  color: string | undefined;
  highlightColor: string | undefined;
  boxColor: string | undefined;
  italic: boolean;
  underline: boolean;
}

export type ControlName = keyof ControllerState;

/** One control change: ControlsChange::to_js_key_value (wysiwyg_types.rs:119-147). */
export type ControlsChange = { readonly [K in ControlName]: { readonly key: K; readonly value: ControllerState[K] } }[ControlName];

/** defaultState (wysiwyg-types.ts:48-61). */
export const DEFAULT_CONTROLLER_STATE: ControllerState = {
  font: '"Roboto Slab - Regular"',
  element: "H1",
  weight: 400,
  align: "Left",
  fontSize: 16,
  color: undefined,
  highlightColor: undefined,
  boxColor: undefined,
  italic: false,
  underline: false,
};

/** controlNameList (wysiwyg-types.ts:74). Its order decides what an element change resets (PB-Q-text-02). */
export const CONTROL_NAMES: readonly ControlName[] = [
  "font",
  "element",
  "weight",
  "align",
  "fontSize",
  "color",
  "highlightColor",
  "boxColor",
  "italic",
  "underline",
];

export type KeyLevel = "leaf" | "element" | "root";

/** Where a control's value is stored: on the text run, its paragraph or the whole value (wysiwyg-types.ts:65-70). */
export function keyLevel(key: ControlName): KeyLevel {
  if (key === "align") return "element";
  if (key === "boxColor") return "root";
  return "leaf";
}

/** font_to_css: `A, B` -> `"A", "B"`. */
export function fontToCss(font: string): string {
  return `"${font.split(", ").join('", "')}"`;
}

// Legacy behavior: components/src/text_editor/font_css_converter.rs:21-27 (PB-Q-text-06): the first and last character
// go, whatever they are. A theme's own list has single quotes and no space ('A','B'), so it stays one odd name that no
// option of the font menu has.
/** font_from_css: `"A", "B"` -> `A, B`. */
export function fontFromCss(css: string): string {
  // Two str::split_at calls: a text of fewer than two bytes, or a first or last character of more than one byte, panics.
  if (css.length === 0) return panic("attempt to subtract with overflow");
  if (css.length === 1 || css.charCodeAt(0) > 0x7f || css.charCodeAt(css.length - 1) > 0x7f) {
    return panic("failed to slice string");
  }
  return css.slice(1, -1).split('", "').join(", ");
}

const isInteger = (value: unknown, max: number): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max;
const isElementType = (value: unknown): value is WysiwygElementType => ELEMENT_TYPES.some((type) => type === value);
const isAlign = (value: unknown): value is WysiwygAlign => ALIGNS.some((align) => align === value);
const isColor = (value: unknown): value is string | null => value === null || typeof value === "string";

/** The editor's report of the controls at the selection, as it leaves the editor (the detail of wysiwyg-controls-change). */
export type ControlsReport = Readonly<Record<ControlName, unknown>>;

// Legacy behavior: components/src/text_editor/wysiwyg_types.rs:54,157-161 (PB-Q-text-28): the report goes through serde into u8 and u16, so a
// saved size above 255 or with a fraction does not decode, and the caller's unwrap is a crash.
/** WysiwygControlsChange::value, before its unwrap. The font is still the CSS list. */
export function decodeControls(report: ControlsReport): Result<ControlsState, string> {
  const { font, element, weight, align, fontSize, color, highlightColor, boxColor, italic, underline } = report;
  const invalid = (field: ControlName): Result<ControlsState, string> => ({ ok: false, error: `invalid value for ${field}` });
  if (typeof font !== "string") return invalid("font");
  if (!isElementType(element)) return invalid("element");
  if (!isInteger(weight, 0xffff)) return invalid("weight");
  if (!isAlign(align)) return invalid("align");
  if (!isInteger(fontSize, 0xff)) return invalid("fontSize");
  if (!isColor(color)) return invalid("color");
  if (!isColor(highlightColor)) return invalid("highlightColor");
  if (!isColor(boxColor)) return invalid("boxColor");
  if (typeof italic !== "boolean") return invalid("italic");
  if (typeof underline !== "boolean") return invalid("underline");
  return { ok: true, value: { font, element, weight, align, fontSize, color, highlightColor, boxColor, italic, underline } };
}
