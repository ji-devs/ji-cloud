// The toolbar's operations on a Slate document, without the page: ./editor-backbone.ts.
import { Editor, Transforms, type Descendant } from "slate";
import { expect, test } from "vitest";
import type { ControlName } from "../types";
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

test("with a caret only the alignment changes (PB-Q-text-03)", () => {
  const backbone = oneRun();
  select(backbone, 3, 3);
  const leafControls: readonly (readonly [ControlName, string | number | boolean])[] = [
    ["font", '"A"'], ["element", "P1"], ["weight", 700], ["fontSize", 24], ["color", "#FF0000FF"], ["highlightColor", "#FF0000FF"], ["italic", true], ["underline", true],
  ];
  for (const [key, value] of leafControls) backbone.setValue(key, value);
  expect(backbone.editor.children).toEqual([{ children: [{ text: "Hello world", element: "H1" }] }]);
  backbone.setValue("align", "Right");
  expect(backbone.editor.children).toEqual([{ align: "Right", children: [{ text: "Hello world", element: "H1" }] }]);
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
  expect([...backbone.keyMaps.keys()]).toEqual(["u", "i"]);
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
