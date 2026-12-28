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
import { ALIGNS, BOLD_WEIGHT, ELEMENT_TYPES, fontToCss, REGULAR_WEIGHT, type ControlsState } from "../types";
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

/** Every font is one file with one weight, which a browser can only show as it is or bold. */
const WEIGHT_OPTIONS: readonly number[] = [REGULAR_WEIGHT, BOLD_WEIGHT];

const ELEMENT_KINDS: Readonly<Record<WysiwygElementType, TextControlKind>> = { H1: "h1", H2: "h2", P1: "p1", P2: "p2" };
const ALIGN_KINDS: Readonly<Record<WysiwygAlign, TextControlKind>> = { Left: "align-left", Center: "align-center", Right: "align-right" };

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

export interface TextEditorControlsPanelProps {
  /** Read once. */
  editor: TextEditor;
}

/** TextEditor::render_controls. */
export function TextEditorControlsPanel(props: TextEditorControlsPanelProps): JSX.Element {
  const editor = props.editor;
  /** null while no text is edited. */
  const controls = (): ControlsState | null => (editor.wysiwygRef.signal() === null ? null : editor.controls.signal());
  const fonts = routedMemo(() => textEditorFontMenu(editor.themeId()));

  const button = (kind: TextControlKind, isActive: () => boolean, onClick: () => void): JSX.Element => (
    <TextEditorControlsButton kind={kind} active={isActive()} host={{ ref: onCapture("click", onClick) }} />
  );
  const weight = (): string => {
    const now = controls();
    return now === null ? "" : readableWeight(now.weight);
  };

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
        <InputSelect label={STR_FONT_LABEL} value={controls()?.font ?? ""} host={{ "data-testid": "text.font", "data-value": controls()?.font ?? "" }}>
          <For each={emitted(fonts)}>
            {(font) => (
              <InputSelectOption
                selected={controls()?.font === font}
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
                selected={controls()?.weight === option}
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
          value={controls()?.fontSize}
          onChange={(value) => setControlValue(editor, { key: "fontSize", value })}
        />
      }
      elements={
        <For each={ELEMENT_TYPES}>
          {(element) => button(ELEMENT_KINDS[element], () => controls()?.element === element, () => setControlValue(editor, { key: "element", value: element }))}
        </For>
      }
      marks={
        <>
          {button("bold", () => controls()?.weight === BOLD_WEIGHT, () => toggleBold(editor))}
          {button("italic", () => controls()?.italic === true, () => toggleItalic(editor))}
          {button("underline", () => controls()?.underline === true, () => toggleUnderline(editor))}
        </>
      }
      colors={<ColorControls editor={editor} />}
      aligns={
        <For each={ALIGNS}>
          {(align) => button(ALIGN_KINDS[align], () => controls()?.align === align, () => setControlValue(editor, { key: "align", value: align }))}
        </For>
      }
    />
  );
}
