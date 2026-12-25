// The toolbar's operations on a Slate document, without the page: ./editor-backbone.ts.
import { Editor, Transforms, type Descendant } from "slate";
import { expect, test } from "vitest";
import { EditorBackbone, WRONG_LEVEL_MESSAGE } from "./editor-backbone";

function withContent(content: Descendant[]): EditorBackbone {
  const backbone = new EditorBackbone();
  backbone.editor.children = content;
  return backbone;
}
const oneRun = (): EditorBackbone => withContent([{ children: [{ text: "Hello world", element: "H1" }] }]);
const select = (backbone: EditorBackbone, from: number, to: number): void =>
  Transforms.select(backbone.editor, { anchor: { path: [0, 0], offset: from }, focus: { path: [0, 0], offset: to } });

test("a control on part of a run splits it", () => {
  const backbone = oneRun();
  select(backbone, 0, 5);
  backbone.setValue("weight", 700);
  expect(backbone.editor.children).toEqual([{ children: [{ text: "Hello", element: "H1", weight: 700 }, { text: " world", element: "H1" }] }]);
});

test("at a caret a control counts for the letters typed next, and the alignment for the paragraph", () => {
  const backbone = oneRun();
  select(backbone, 5, 5);
  backbone.setValue("weight", 700);
  backbone.setValue("italic", true);
  expect(backbone.editor.children).toEqual([{ children: [{ text: "Hello world", element: "H1" }] }]);
  expect(backbone.getSelectedLeaf()).toMatchObject({ weight: 700, italic: true, element: "H1" });
  backbone.setValue("weight", undefined);
  backbone.editor.insertText("!");
  expect(backbone.editor.children).toEqual([{ children: [{ text: "Hello", element: "H1" }, { text: "!", element: "H1", italic: true }, { text: " world", element: "H1" }] }]);
  backbone.setValue("align", "Right");
  expect(backbone.editor.children).toMatchObject([{ align: "Right" }]);
});

test("in an empty paragraph a control changes the paragraph", () => {
  const backbone = withContent([{ children: [{ text: "", element: "H1" }] }]);
  select(backbone, 0, 0);
  backbone.setValue("fontSize", 30);
  expect(backbone.editor.children).toEqual([{ children: [{ text: "", element: "H1", fontSize: 30 }] }]);
});

test("a text style changes the selected letters, or at a caret the paragraph, and their own formats go", () => {
  const content = (): Descendant[] => [
    { align: "Center", children: [{ text: "ab", element: "H1", weight: 700, underline: true }, { text: "cd", element: "H2", italic: true }] },
    { children: [{ text: "ef", element: "H1", italic: true }] },
  ];
  const atCaret = withContent(content());
  select(atCaret, 1, 1);
  atCaret.setTextStyle("P1");
  expect(atCaret.editor.children).toEqual([{ children: [{ text: "abcd", element: "P1" }] }, content()[1]]);
  const selected = withContent(content());
  select(selected, 0, 1);
  selected.setTextStyle("P2");
  expect(selected.editor.children).toMatchObject([{ children: [{ text: "a", element: "P2" }, { text: "b", weight: 700 }, { text: "cd", italic: true }] }, {}]);
});

test("undefined removes the key, and runs that became equal join", () => {
  const backbone = oneRun();
  select(backbone, 0, 5);
  backbone.setValue("italic", true);
  Transforms.select(backbone.editor, Editor.range(backbone.editor, []));
  backbone.setValue("italic", undefined);
  expect(backbone.editor.children).toEqual([{ children: [{ text: "Hello world", element: "H1" }] }]);
});

test("the shortcuts turn a mark on and off by the first run of the selection", () => {
  const backbone = oneRun();
  select(backbone, 0, 5);
  backbone.keyMaps.get("i")?.();
  backbone.keyMaps.get("u")?.();
  expect(backbone.getSelectedLeaf()).toMatchObject({ italic: true, underline: true });
  backbone.keyMaps.get("i")?.();
  expect(backbone.editor.children).toEqual([{ children: [{ text: "Hello", element: "H1", underline: true }, { text: " world", element: "H1" }] }]);
  backbone.keyMaps.get("b")?.();
  expect(backbone.getSelectedLeaf()).toMatchObject({ weight: 700 });
  backbone.keyMaps.get("b")?.();
  expect(backbone.getSelectedLeaf()).not.toHaveProperty("weight");
});

test("the box colour is not of the document", () => {
  const backbone = oneRun();
  select(backbone, 0, 5);
  expect(() => backbone.setValue("boxColor", "#FF0000FF")).toThrow(WRONG_LEVEL_MESSAGE);
});

test("the selected run and paragraph are the first ones; without a selection there is none", () => {
  const backbone = withContent([{ children: [{ text: "a", element: "H1" }] }, { align: "Center", children: [{ text: "b", element: "P1" }] }]);
  expect(backbone.getSelectedLeaf()).toBeUndefined();
  expect(backbone.getSelectedElement()).toBeUndefined();
  Transforms.select(backbone.editor, { path: [1, 0], offset: 0 });
  expect(backbone.getSelectedLeaf()).toMatchObject({ text: "b" });
  expect(backbone.getSelectedElement()).toMatchObject({ align: "Center" });
  Transforms.select(backbone.editor, Editor.range(backbone.editor, []));
  expect(backbone.getSelectedLeaf()).toMatchObject({ text: "a" });
});
