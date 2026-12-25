// The rich-text editor of a TextEditor, in the page while a text is being edited.
//
// Owns: components/src/text_editor/dom/wysiwyg.rs.
// Consumers: systems/stickers/text/text.tsx only: this file is the one way to React and Slate, which players must not load.
// Cases: slate/slate-editor.test.tsx, wysiwyg.test.tsx.
import type { JSX } from "@solidjs/web";
import { unwrapOkJi } from "../../../lib/crash";
import { SlateEditor } from "./slate/slate-editor";
import { clearWysiwygRef, setWysiwygRef, type TextEditor } from "./state";
import { decodeControls, DEFAULT_ELEMENT, fontFromCss } from "./types";

export interface TextEditorWysiwygProps {
  /** Read once. */
  editor: TextEditor;
}

/** TextEditor::render_wysiwyg. */
export function TextEditorWysiwyg(props: TextEditorWysiwygProps): JSX.Element {
  const editor = props.editor;
  return (
    <SlateEditor
      themeId={editor.themeId()}
      elementDefault={DEFAULT_ELEMENT}
      onMount={(handle) => setWysiwygRef(editor, handle)}
      onUnmount={() => clearWysiwygRef(editor)}
      onControlsChange={(report) => {
        const controls = unwrapOkJi(decodeControls(report));
        editor.controls.set({ ...controls, font: fontFromCss(controls.font) });
      }}
      onChange={(value) => editor.callbacks.onChange?.(value)}
      onBlur={() => editor.callbacks.onBlur?.()}
    />
  );
}
