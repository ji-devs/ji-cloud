// The text toolbar of a board editor's sidebar.
//
// Owns: components/src/text_editor/dom/text_editor_controls/text_editor_controls.rs and TextEditor::handle_fonts of
// state.rs:94-111.
// Consumers: the Text tab of every board kind's sidebar. No React is reachable from here.
// The insert button works while no text is being edited, everything else only while one is.
// Cases: controls.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import type { WysiwygAlign, WysiwygElementType } from "../../../../contract/index";
import { onCapture } from "../../../../lib/listen";
import { DEFAULT_TEXT_VALUE, textValueFromStr } from "../../../../lib/module-body/design";
import { emitted, routedMemo } from "../../../../lib/routed";
import { textEditorFontMenu } from "../../../../lib/themes";
import { HebrewButtons } from "../../../../ui/hebrew-buttons/hebrew-buttons";
import { InputSelectOption } from "../../../../ui/input-select-option/input-select-option";
import { InputSelect } from "../../../../ui/input-select/input-select";
import { setControlValue, toggleBold, toggleItalic, toggleUnderline, type TextEditor } from "../state";
import { ALIGNS, BOLD_WEIGHT, ELEMENT_TYPES, fontToCss } from "../types";
import { ColorControls } from "./color-controls";
import { TextEditorControls } from "./text-editor-controls";
import { TextEditorControlsButton, type TextControlKind } from "./text-editor-controls-button";
import { TextEditorControlsInputNumber } from "./text-editor-controls-input-number";
import { TextEditorControlsInsertButton } from "./text-editor-controls-insert-button";

const STR_WEIGHT_LABEL = "Weight";
const STR_FONT_LABEL = "Font";
const STR_WEIGHT_200 = "Light";
const STR_WEIGHT_400 = "Regular";
const STR_WEIGHT_700 = "Bold";
const STR_WEIGHT_900 = "Bolder";
const STR_WEIGHT_CUSTOM = "Custom";

const WEIGHT_OPTIONS: readonly number[] = [200, 400, 700, 900];

const ELEMENT_KINDS: Readonly<Record<WysiwygElementType, TextControlKind>> = { H1: "h1", H2: "h2", P1: "p1", P2: "p2" };
const ALIGN_KINDS: Readonly<Record<WysiwygAlign, TextControlKind>> = { Left: "align-left", Center: "align-center", Right: "align-right" };

/** The size a change that is no u8 becomes (text_editor_controls.rs:70). */
const FALLBACK_FONT_SIZE = 24;

function readableWeight(weight: number): string {
  switch (weight) {
    case 200:
      return STR_WEIGHT_200;
    case 400:
      return STR_WEIGHT_400;
    case 700:
      return STR_WEIGHT_700;
    case 900:
      return STR_WEIGHT_900;
    default:
      return STR_WEIGHT_CUSTOM;
  }
}

// Legacy behavior: components/src/text_editor/dom/text_editor_controls/text_editor_controls.rs:70 (PB-Q-text-10): the control goes up to 300, a u8 to 255,
// so one step past 255 is 24.
/** `value.parse::<u8>().unwrap_or(24)` */
export function parseFontSize(value: string): number {
  const size = /^\+?\d+$/.test(value) ? Number(value) : FALLBACK_FONT_SIZE;
  return size > 0xff ? FALLBACK_FONT_SIZE : size;
}

export interface TextEditorControlsPanelProps {
  /** Read once. */
  editor: TextEditor;
}

/** TextEditor::render_controls. */
export function TextEditorControlsPanel(props: TextEditorControlsPanelProps): JSX.Element {
  const editor = props.editor;
  const controls = editor.controls.signal;
  const fonts = routedMemo(() => textEditorFontMenu(editor.themeId()));

  const button = (kind: TextControlKind, isActive: () => boolean, onClick: () => void): JSX.Element => (
    <TextEditorControlsButton kind={kind} active={isActive()} host={{ ref: onCapture("click", onClick) }} />
  );
  const weight = (): string => readableWeight(controls().weight);

  return (
    <TextEditorControls
      controlsDisabled={editor.wysiwygRef.signal() === null}
      hebrewButtons={<HebrewButtons />}
      insertButton={
        <TextEditorControlsInsertButton
          disabled={editor.wysiwygRef.signal() !== null}
          host={{ ref: onCapture("click", () => editor.callbacks.onNewText?.(textValueFromStr(DEFAULT_TEXT_VALUE))) }}
        />
      }
      font={
        <InputSelect label={STR_FONT_LABEL} value={controls().font} host={{ "data-testid": "text.font", "data-value": controls().font }}>
          <For each={emitted(fonts)}>
            {(font) => (
              <InputSelectOption
                selected={controls().font === font}
                onSelected={({ selected }) => { if (selected) setControlValue(editor, { key: "font", value: fontToCss(font) }); }}
                host={{ "data-testid": "text.option", style: { "font-family": fontToCss(font) } }}
              >
                {font}
              </InputSelectOption>
            )}
          </For>
        </InputSelect>
      }
      weight={
        <InputSelect label={STR_WEIGHT_LABEL} value={weight()} host={{ "data-testid": "text.weight", "data-value": weight() }}>
          <For each={WEIGHT_OPTIONS}>
            {(option) => (
              <InputSelectOption
                selected={controls().weight === option}
                onSelected={({ selected }) => { if (selected) setControlValue(editor, { key: "weight", value: option }); }}
                host={{ "data-testid": "text.option", style: { "font-weight": option } }}
              >
                {readableWeight(option)}
              </InputSelectOption>
            )}
          </For>
        </InputSelect>
      }
      fontSize={
        <TextEditorControlsInputNumber
          value={controls().fontSize}
          onChange={({ value }) => setControlValue(editor, { key: "fontSize", value: parseFontSize(value) })}
        />
      }
      elements={
        <For each={ELEMENT_TYPES}>
          {(element) => button(ELEMENT_KINDS[element], () => controls().element === element, () => setControlValue(editor, { key: "element", value: element }))}
        </For>
      }
      marks={
        <>
          {button("bold", () => controls().weight === BOLD_WEIGHT, () => toggleBold(editor))}
          {button("italic", () => controls().italic, () => toggleItalic(editor))}
          {button("underline", () => controls().underline, () => toggleUnderline(editor))}
        </>
      }
      colors={<ColorControls editor={editor} />}
      aligns={
        <For each={ALIGNS}>
          {(align) => button(ALIGN_KINDS[align], () => controls().align === align, () => setControlValue(editor, { key: "align", value: align }))}
        </For>
      }
    />
  );
}
