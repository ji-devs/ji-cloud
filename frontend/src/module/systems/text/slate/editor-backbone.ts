// The Slate editor object and the operations of the toolbar and the shortcuts on it.
//
// Owns: elements/src/core/wysiwyg/slate-wysiwyg-react/EditorBackbone.ts, without isMarkActive, which nothing called (PB-Q-text-22).
// Consumers: ./slate-editor.tsx, ./editor-component.ts.
// Legacy behavior: elements/src/core/wysiwyg/slate-wysiwyg-react/EditorBackbone.ts:57 (PB-Q-text-13): no slate-history, so Ctrl+Z is the module's own undo,
// one step per keystroke.
// Cases: editor-backbone.test.ts.
import { createEditor, Editor, Element as SlateElement, Text, Transforms, type BaseEditor } from "slate";
import { withReact, type ReactEditor } from "slate-react";
import type { WysiwygElement, WysiwygLeaf } from "../../../../contract/index";
import { keyLevel, type ControlName, type ControlsChange } from "../types";

declare module "slate" {
  interface CustomTypes {
    Editor: BaseEditor & ReactEditor;
    Element: WysiwygElement;
    Text: WysiwygLeaf;
  }
}

/** Thrown for boxColor, which is not in Slate's document. An element change runs into it (PB-Q-text-02). */
export const WRONG_LEVEL_MESSAGE = "Should not be handled on this level";

const isText = (node: unknown): node is WysiwygLeaf => Text.isText(node);
const isElement = (node: unknown): node is WysiwygElement => SlateElement.isElement(node);

export class EditorBackbone {
  readonly editor: BaseEditor & ReactEditor = withReact(createEditor());

  // Legacy behavior: elements/src/core/wysiwyg/slate-wysiwyg-react/EditorBackbone.ts:62-66 (PB-Q-text-12): with Ctrl only, also on a Mac, by the lower-case key.
  readonly keyMaps: ReadonlyMap<string, () => void> = new Map([
    ["u", () => this.toggleMark("underline")],
    ["i", () => this.toggleMark("italic")],
  ]);

  toggleMark(key: "underline" | "italic"): void {
    const isActive = this.getSelectedLeaf()?.[key];
    Transforms.setNodes(this.editor, { [key]: isActive ? null : true }, { match: isText, split: true });
  }

  /** The first text run of the selection. */
  getSelectedLeaf(): WysiwygLeaf | undefined {
    if (!this.editor.selection) return undefined;
    for (const [leaf] of Editor.nodes(this.editor, { at: this.editor.selection, match: isText })) return leaf;
    throw new TypeError("no text run at the selection");
  }

  /** The first paragraph of the selection. */
  getSelectedElement(): WysiwygElement | undefined {
    if (!this.editor.selection) return undefined;
    for (const [element] of Editor.nodes(this.editor, { at: this.editor.selection, match: isElement })) return element;
    throw new TypeError("no paragraph at the selection");
  }

  // Legacy behavior: elements/src/core/wysiwyg/slate-wysiwyg-react/EditorBackbone.ts:116-136 (PB-Q-text-03): `split` returns early for a caret, so only the
  // alignment works without a selected text.
  /** undefined removes the key. */
  setValue(key: ControlName, value: ControlsChange["value"]): void {
    switch (keyLevel(key)) {
      case "element":
        return Transforms.setNodes(this.editor, { [key]: value });
      case "leaf":
        return Transforms.setNodes(this.editor, { [key]: value }, { match: isText, split: true });
      case "root":
        throw new Error(WRONG_LEVEL_MESSAGE);
    }
  }
}
