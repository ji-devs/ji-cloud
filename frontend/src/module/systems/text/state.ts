// The one text editor of a module editor: the toolbar's controls, the mounted rich-text editor and the value it shows.
//
// Owns: components/src/text_editor/{state,callbacks}.rs and ColorState of dom/text_editor_controls/color_controls.rs.
// Consumers: every board kind's edit Base creates one; systems/stickers/text shows it on the selected sticker; the
// sidebar's Text tab renders its controls (./text-editor-controls/controls.tsx).
// No React here or below: the editor component hands its methods over in `wysiwygRef`.
// Cases: state.test.ts.
import { rethrowIfCrash, type ThemeId } from "../../../contract/index";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { hexToRgba8, rgba8ToHex } from "../../../lib/colors";
import type { Rgba8 } from "../../../lib/themes";
import { createColorSelector, type ColorSelector } from "../../../ui/color-select/state";
import { BOLD_WEIGHT, INITIAL_CONTROLS, REGULAR_WEIGHT, type ControlsChange, type ControlsState } from "./types";

export interface TextEditorCallbacks {
  /** "Insert textbox": the value of the new text. */
  readonly onNewText?: ((value: string) => void) | undefined;
  /** Each change of the value: every keystroke, every applied control. */
  readonly onChange?: ((value: string) => void) | undefined;
  /** The focus left the editor for something other than the toolbar or the Hebrew keyboard. */
  readonly onBlur?: (() => void) | undefined;
}

/** The methods of the mounted editor (the public members of wysiwyg-base.ts). Each may throw, as they did. */
export interface WysiwygHandle {
  /** valueAsString: "" is the empty value; throws on text that is not JSON and then keeps the value it had. */
  setValueAsString(value: string): void;
  clearValue(): void;
  selectAll(): void;
  setControlValue(change: ControlsChange): void;
}

export type ColorSelectFor = "text" | "highlight" | "box";

export interface ColorState {
  readonly selectFor: Mutable<ColorSelectFor | null>;
  readonly picker: ColorSelector;
}

export interface TextEditor {
  readonly controls: Mutable<ControlsState>;
  /** null while no editor is mounted: the toolbar is disabled then. */
  readonly wysiwygRef: Mutable<WysiwygHandle | null>;
  /** What the next editor to mount shows. */
  readonly value: { current: string | null };
  /** The next editor to mount only styles its text, and says this to who writes in it. null: the text can be written. */
  readonly lockedNotice: { current: string | null };
  /** Reactive. */
  readonly themeId: () => ThemeId;
  readonly colorState: ColorState;
  readonly callbacks: TextEditorCallbacks;
}

/** TextEditor::new. `themeId` is read reactively. */
export function createTextEditor(themeId: () => ThemeId, value: string | null, callbacks: TextEditorCallbacks): TextEditor {
  const selectFor = createMutable<ColorSelectFor | null>(null);
  const editor: TextEditor = {
    controls: createMutable(INITIAL_CONTROLS),
    wysiwygRef: createMutable<WysiwygHandle | null>(null),
    value: { current: value },
    lockedNotice: { current: null },
    themeId,
    colorState: { selectFor, picker: createColorSelector(themeId, null, undefined, (color) => onColorSelected(editor, color)) },
    callbacks,
  };
  return editor;
}

function onColorSelected(editor: TextEditor, picked: Rgba8 | null): void {
  const value = picked === null ? undefined : rgba8ToHex(picked);
  switch (editor.colorState.selectFor.get()) {
    case "highlight":
      return setControlValue(editor, { key: "highlightColor", value });
    case "text":
      return setControlValue(editor, { key: "color", value });
    case "box":
      return setControlValue(editor, { key: "boxColor", value });
    case null:
      return;
  }
}

/** Opens the picker for one of the three colours, with the colour at the selection chosen. */
export function openColorSelect(editor: TextEditor, target: ColorSelectFor): void {
  editor.colorState.selectFor.set(target);
  const controls = editor.controls.get();
  const color = target === "text" ? controls.color : target === "highlight" ? controls.highlightColor : controls.boxColor;
  editor.colorState.picker.value.set(color === null ? null : hexToRgba8(color));
}

/** A method of the mounted editor that throws is ignored: Rust dropped the Result of the call (`let _ =`). */
function attempt(call: () => void): void {
  try {
    call();
  } catch (error) {
    rethrowIfCrash(error);
  }
}

function updateWysiwygValue(editor: TextEditor, wysiwyg: WysiwygHandle): void {
  const value = editor.value.current;
  attempt(() => (value === null ? wysiwyg.clearValue() : wysiwyg.setValueAsString(value)));
}

/** TextEditor::set_value. null is the empty value. A mounted editor does not show it (./slate/slate-editor.tsx). */
export function setTextEditorValue(editor: TextEditor, value: string | null): void {
  editor.value.current = value;
  const wysiwyg = editor.wysiwygRef.get();
  if (wysiwyg !== null) updateWysiwygValue(editor, wysiwyg);
}

/** set_wysiwyg_ref: the editor is in the page; it takes the value before its first render. */
export function setWysiwygRef(editor: TextEditor, wysiwyg: WysiwygHandle): void {
  updateWysiwygValue(editor, wysiwyg);
  editor.wysiwygRef.set(wysiwyg);
}

/** clear_wysiwyg_ref */
export function clearWysiwygRef(editor: TextEditor): void {
  editor.wysiwygRef.set(null);
}

/** set_control_value: nothing without a mounted editor. */
export function setControlValue(editor: TextEditor, change: ControlsChange): void {
  attempt(() => editor.wysiwygRef.get()?.setControlValue(change));
}

export function toggleBold(editor: TextEditor): void {
  setControlValue(editor, { key: "weight", value: editor.controls.get().weight === BOLD_WEIGHT ? REGULAR_WEIGHT : BOLD_WEIGHT });
}
export function toggleItalic(editor: TextEditor): void {
  setControlValue(editor, { key: "italic", value: !editor.controls.get().italic });
}
export function toggleUnderline(editor: TextEditor): void {
  setControlValue(editor, { key: "underline", value: !editor.controls.get().underline });
}
