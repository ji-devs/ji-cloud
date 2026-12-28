// The state of the text toolbar's controls and the control changes it sends to the editor.
//
// Owns: components/src/text_editor/{wysiwyg_types,config,font_css_converter}.rs and the control lists of
// elements/src/core/wysiwyg/wysiwyg-types.ts.
// Consumers: ./state.ts, ./text-editor-controls, ./slate.
// Not here: ControlsChange::Direction and enum Direction (wysiwyg_types.rs:13-24,113), which nothing sends or reads
// (PB-Q-text-22). The stored value's shape is the contract's (contract/wire/wysiwyg.ts).
// Cases: types.test.ts.
import type { WysiwygAlign, WysiwygElementType } from "../../../contract/index";
import { hexToRgba8, isHexColor, rgba8ToHex } from "../../../lib/colors";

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

/** ControlsState::new. The toolbar shows none of it while no text is edited. */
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

/** controlNameList (wysiwyg-types.ts:74). */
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

/** font_from_css: `"A", "B"`, or the theme's `'A','B'`, -> `A, B`. */
export function fontFromCss(css: string): string {
  return css.split(",").map((family) => family.trim().replace(/^["']|["']$/g, "")).join(", ");
}

/** Whether two values of a control look the same, however they are written. */
export function isSameControl(key: ControlName, a: unknown, b: unknown): boolean {
  if (typeof a === "string" && typeof b === "string") {
    if (key === "font") return fontFromCss(a) === fontFromCss(b);
    if (isHexColor(a) && isHexColor(b)) return rgba8ToHex(hexToRgba8(a)) === rgba8ToHex(hexToRgba8(b));
  }
  return a === b;
}

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;
export const isElementType = (value: unknown): value is WysiwygElementType => ELEMENT_TYPES.some((type) => type === value);
const isAlign = (value: unknown): value is WysiwygAlign => ALIGNS.some((align) => align === value);
const toColor = (value: unknown): string | null => (typeof value === "string" && isHexColor(value) ? value : null);

/** The editor's report of the controls at the selection, as it leaves the editor (the detail of wysiwyg-controls-change). */
export type ControlsReport = Readonly<Record<ControlName, unknown>>;

/** What the toolbar shows of a report. A saved text can hold anything: what is no value of its control shows as the default. */
export function decodeControls(report: ControlsReport): ControlsState {
  const { font, element, weight, align, fontSize, color, highlightColor, boxColor, italic, underline } = report;
  return {
    font: typeof font === "string" ? fontFromCss(font) : INITIAL_CONTROLS.font,
    element: isElementType(element) ? element : INITIAL_CONTROLS.element,
    weight: isNumber(weight) ? weight : INITIAL_CONTROLS.weight,
    align: isAlign(align) ? align : INITIAL_CONTROLS.align,
    fontSize: isNumber(fontSize) ? fontSize : INITIAL_CONTROLS.fontSize,
    color: toColor(color),
    highlightColor: toColor(highlightColor),
    boxColor: toColor(boxColor),
    italic: italic === true,
    underline: underline === true,
  };
}
