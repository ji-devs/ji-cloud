// The text editor's state without a page: ./state.ts.
import { expect, test, vi } from "vitest";
import {
  clearWysiwygRef, createTextEditor, openColorSelect, setControlValue, setTextEditorValue, setWysiwygRef,
  toggleBold, toggleItalic, toggleUnderline, type TextEditor, type WysiwygHandle,
} from "./state";
import { INITIAL_CONTROLS } from "./types";

function fakeWysiwyg() {
  return { setValueAsString: vi.fn(), clearValue: vi.fn(), selectAll: vi.fn(), setControlValue: vi.fn() } satisfies WysiwygHandle;
}
const create = (value: string | null = null): TextEditor => createTextEditor(() => "Blank", value, {});

test("an editor that mounts takes the value first, null as the empty one", () => {
  const editor = create("abc");
  const first = fakeWysiwyg();
  first.setValueAsString.mockImplementation(() => expect(editor.wysiwygRef.get()).toBeNull());
  setWysiwygRef(editor, first);
  expect(first.setValueAsString).toHaveBeenCalledExactlyOnceWith("abc");
  expect(editor.wysiwygRef.get()).toBe(first);
  clearWysiwygRef(editor);
  setTextEditorValue(editor, null);
  const second = fakeWysiwyg();
  setWysiwygRef(editor, second);
  expect(second.clearValue).toHaveBeenCalledOnce();
  setTextEditorValue(editor, "x");
  expect(second.setValueAsString).toHaveBeenCalledExactlyOnceWith("x");
});

test("what the mounted editor throws is ignored", () => {
  const editor = create("{");
  const wysiwyg = fakeWysiwyg();
  for (const method of Object.values(wysiwyg)) method.mockImplementation(() => { throw new Error("no"); });
  setWysiwygRef(editor, wysiwyg);
  setControlValue(editor, { key: "italic", value: true });
  expect(editor.wysiwygRef.get()).toBe(wysiwyg);
});

test("the toggles go by the reported controls, and do nothing without an editor", () => {
  const editor = create();
  toggleBold(editor);
  const wysiwyg = fakeWysiwyg();
  setWysiwygRef(editor, wysiwyg);
  toggleBold(editor);
  editor.controls.set({ ...INITIAL_CONTROLS, weight: 700, italic: true });
  toggleBold(editor);
  toggleItalic(editor);
  toggleUnderline(editor);
  expect(wysiwyg.setControlValue.mock.calls.map(([change]) => change)).toEqual([
    { key: "weight", value: 700 }, { key: "weight", value: 400 }, { key: "italic", value: false }, { key: "underline", value: true },
  ]);
});

test("the picker opens on the colour of its control; a saved colour that is not hexadecimal crashes", () => {
  const editor = create();
  editor.controls.set({ ...INITIAL_CONTROLS, color: "#FF0000FF", highlightColor: "red" });
  openColorSelect(editor, "text");
  expect(editor.colorState.selectFor.get()).toBe("text");
  expect(editor.colorState.picker.value.get()).toMatchObject({ r: 255, g: 0, b: 0, a: 255 });
  openColorSelect(editor, "box");
  expect(editor.colorState.picker.value.get()).toBeNull();
  expect(() => openColorSelect(editor, "highlight")).toThrow();
});
