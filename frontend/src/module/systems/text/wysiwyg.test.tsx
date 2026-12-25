// The editor with its state and its toolbar: ./wysiwyg.tsx. What Slate does with each control is ./slate's own test.
import { flush, Show } from "solid-js";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createMutable } from "../../../lib/mutable";
import { get, mount, stubBrowser, unmountAll } from "../../../ui/overlay/testing";
import { createTextEditor, setTextEditorValue } from "./state";
import { TextEditorWysiwyg } from "./wysiwyg";

const stored = (text: string): string => JSON.stringify({ version: "0.1.0", content: [{ children: [{ text, element: "P1", fontSize: 30 }] }] });

beforeEach(stubBrowser);
afterEach(async () => {
  unmountAll();
  await Promise.resolve();
  vi.unstubAllGlobals();
});

test("shows the value it had when it mounted, and the next one shows the value set since", () => {
  const editor = createTextEditor(() => "Blank", stored("one"), {});
  const shown = createMutable(true);
  mount(() => <Show when={shown.signal()}><TextEditorWysiwyg editor={editor} /></Show>);
  const text = (): string | null => get('[data-testid="moduleEditor.textEditor"]', HTMLElement).textContent;
  expect(text()).toBe("one");
  expect(editor.wysiwygRef.get()).not.toBeNull();
  setTextEditorValue(editor, stored("two"));
  flush();
  expect(text()).toBe("one");
  shown.set(false);
  flush();
  expect(editor.wysiwygRef.get()).toBeNull();
  shown.set(true);
  flush();
  expect(text()).toBe("two");
});

test("a value that is not JSON leaves an empty editor, not a crash", () => {
  const editor = createTextEditor(() => "Blank", "{", {});
  mount(() => <TextEditorWysiwyg editor={editor} />);
  expect(get('[data-testid="moduleEditor.textEditor"] p', HTMLElement)).toBeDefined();
  expect(editor.wysiwygRef.get()).not.toBeNull();
});
