// The three colour buttons of the text toolbar and the picker they share.
//
// Owns: components/src/text_editor/dom/text_editor_controls/color_controls.rs (its state is ../state.ts).
// Consumers: ./controls.tsx.
// The picker stays open after a choice; a mousedown outside closes it.
// Cases: controls.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { AnchoredOverlay } from "../../../../ui/anchored-overlay/anchored-overlay";
import { ColorSelect } from "../../../../ui/color-select/color-select";
import { openColorSelect, type ColorSelectFor, type TextEditor } from "../state";
import styles from "./color-controls.module.css";
import { TextEditorControlsButton, type TextControlKind } from "./text-editor-controls-button";

const BUTTONS: readonly { readonly kind: TextControlKind; readonly selectFor: ColorSelectFor }[] = [
  { kind: "color", selectFor: "text" },
  { kind: "highlight-color", selectFor: "highlight" },
  { kind: "box-color", selectFor: "box" },
];

export function ColorControls(props: { editor: TextEditor }): JSX.Element {
  const { selectFor, picker } = props.editor.colorState;
  return (
    <AnchoredOverlay
      positionY="top-in"
      positionX="right-out"
      styled
      open={selectFor.signal() !== null}
      onClose={() => selectFor.set(null)}
      overlayClass={styles["overlay"]}
      host={{ "data-slot": "colors", "data-testid": "text.colors" }}
      anchor={
        <div style={{ display: "flex", "justify-content": "space-evenly" }}>
          <For each={BUTTONS}>
            {(button) => (
              <TextEditorControlsButton
                kind={button.kind}
                active={selectFor.signal() === button.selectFor}
                host={{ ref: onCapture("click", () => openColorSelect(props.editor, button.selectFor)) }}
              />
            )}
          </For>
        </div>
      }
      overlay={<ColorSelect state={picker} removable={selectFor.signal() !== "text"} />}
    />
  );
}
