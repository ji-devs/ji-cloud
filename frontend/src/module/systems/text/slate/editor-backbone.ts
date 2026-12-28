// The Slate editor object and the operations of the toolbar and the shortcuts on it.
//
// Owns: elements/src/core/wysiwyg/slate-wysiwyg-react/EditorBackbone.ts, without isMarkActive, which nothing called (PB-Q-text-22).
// Consumers: ./slate-editor.tsx, ./editor-component.ts.
// Legacy behavior: elements/src/core/wysiwyg/slate-wysiwyg-react/EditorBackbone.ts:57 (PB-Q-text-13): no slate-history, so Ctrl+Z is the module's own undo,
// one step per keystroke.
// Cases: editor-backbone.test.ts.
import { createEditor, Editor, Element as SlateElement, Node, Range, Text, Transforms, type BaseEditor } from "slate";
import { withReact, type ReactEditor } from "slate-react";
import type { WysiwygElement, WysiwygLeaf } from "../../../../contract/index";
import { BOLD_WEIGHT, CONTROL_NAMES, keyLevel, type ControlName, type ControlsChange } from "../types";

declare module "slate" {
  interface CustomTypes {
    Editor: BaseEditor & ReactEditor;
    Element: WysiwygElement;
    Text: WysiwygLeaf;
  }
}

/** Thrown for boxColor, which is not in Slate's document. */
export const WRONG_LEVEL_MESSAGE = "Should not be handled on this level";

const isText = (node: unknown): node is WysiwygLeaf => Text.isText(node);
const isElement = (node: unknown): node is WysiwygElement => SlateElement.isElement(node);

/** By ControlName; undefined removes the key. */
type LeafMarks = { [name: string]: ControlsChange["value"] };

export class EditorBackbone {
  readonly editor: BaseEditor & ReactEditor = withReact(createEditor());

  /** By the Latin letter of the key, with Ctrl or Cmd. */
  readonly keyMaps: ReadonlyMap<string, () => void> = new Map([
    ["b", () => this.setLeaves({ weight: this.getSelectedLeaf()?.weight === BOLD_WEIGHT ? undefined : BOLD_WEIGHT })],
    ["u", () => this.toggleMark("underline")],
    ["i", () => this.toggleMark("italic")],
  ]);

  /** From now on the letters stay as they are; `onRefused` hears of each try to change them. */
  lockLetters(onRefused: () => void): void {
    const { editor } = this;
    const refused = { insertText: onRefused, insertBreak: onRefused, insertSoftBreak: onRefused, insertData: onRefused, insertFragment: onRefused };
    Object.assign(editor, refused, { deleteBackward: onRefused, deleteForward: onRefused, deleteFragment: onRefused });
  }

  selectAll(): void {
    Transforms.select(this.editor, []);
  }

  toggleMark(key: "underline" | "italic"): void {
    this.setLeaves({ [key]: this.getSelectedLeaf()?.[key] ? undefined : true });
  }

  /** The text runs of the selection. */
  getSelectedLeaves(): WysiwygLeaf[] {
    const { selection } = this.editor;
    if (!selection) return [];
    return Array.from(Editor.nodes(this.editor, { at: selection, match: isText }), ([leaf]) => leaf);
  }

  /** The first text run of the selection, with what a control changed at the caret for the next letters. */
  getSelectedLeaf(): WysiwygLeaf | undefined {
    if (!this.editor.selection) return undefined;
    const [leaf] = this.getSelectedLeaves();
    if (leaf === undefined) throw new TypeError("no text run at the selection");
    return this.editor.marks === null ? leaf : { text: leaf.text ?? "", ...this.editor.marks };
  }

  /** The first paragraph of the selection. */
  getSelectedElement(): WysiwygElement | undefined {
    if (!this.editor.selection) return undefined;
    for (const [element] of Editor.nodes(this.editor, { at: this.editor.selection, match: isElement })) return element;
    throw new TypeError("no paragraph at the selection");
  }

  /** Changes the selected letters; at a caret, the letters typed next, or the whole paragraph while it is empty. */
  private setLeaves(values: LeafMarks): void {
    const { editor } = this;
    if (!editor.selection) return;
    if (Range.isExpanded(editor.selection)) {
      Transforms.setNodes(editor, values, { match: isText, split: true });
      return;
    }
    const paragraph = this.getSelectedElement();
    if (paragraph !== undefined && Node.string(paragraph) === "") {
      Transforms.setNodes(editor, values, { match: isText });
      return;
    }
    const marks = Object.entries({ ...Editor.marks(editor), ...values }).filter(([, value]) => value !== undefined);
    editor.marks = Object.fromEntries(marks);
    editor.onChange();
  }

  /** undefined removes the key. */
  setValue(key: ControlName, value: ControlsChange["value"]): void {
    switch (keyLevel(key)) {
      case "element":
        return Transforms.setNodes(this.editor, { [key]: value });
      case "leaf":
        return this.setLeaves({ [key]: value });
      case "root":
        throw new Error(WRONG_LEVEL_MESSAGE);
    }
  }

  /** Gives the selected letters, or at a caret the whole paragraph, a text style. Their own formats and the alignment go. */
  setTextStyle(style: ControlsChange["value"]): void {
    const { editor } = this;
    if (!editor.selection) return;
    const values: LeafMarks = {};
    for (const name of CONTROL_NAMES) if (keyLevel(name) === "leaf") values[name] = undefined;
    values["element"] = style;
    if (Range.isExpanded(editor.selection)) {
      Transforms.setNodes(editor, values, { match: isText, split: true });
    } else {
      editor.marks = null;
      Transforms.setNodes(editor, values, { at: editor.selection.anchor.path.slice(0, 1), match: isText, mode: "all" });
    }
    this.setValue("align", undefined);
  }
}
