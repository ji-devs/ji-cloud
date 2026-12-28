import { expect, it, vi } from "vitest";
import { keyboardTargetOf, registerKeyboardTarget } from "./keyboard-target";

it("finds the editor around the focused element until it is removed", () => {
  const editor = document.createElement("div");
  const inner = document.createElement("p");
  editor.append(inner);
  const target = { setTextAtSelection: vi.fn(), triggerBackspace: vi.fn() };
  expect(keyboardTargetOf(inner)).toBeUndefined();
  const remove = registerKeyboardTarget(editor, target);
  expect(keyboardTargetOf(inner)).toBe(target);
  expect(keyboardTargetOf(editor)).toBe(target);
  expect(keyboardTargetOf(document.body)).toBeUndefined();
  expect(keyboardTargetOf(null)).toBeUndefined();
  remove();
  expect(keyboardTargetOf(inner)).toBeUndefined();
});
