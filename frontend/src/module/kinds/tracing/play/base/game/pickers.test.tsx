import { afterEach, expect, it, vi } from "vitest";
import { click, get, mount, unmountAll } from "../../../../../../ui/overlay/testing";
import { TracingColorPicker } from "./tracing-color-picker";
import { TracingCursorPicker, type CursorOption } from "./tracing-cursor-picker";

afterEach(unmountAll);

const radio = (label: string): HTMLElement => get(`[aria-label="${label}"]`, HTMLElement);
function press(key: string): boolean {
  return get('[role="radiogroup"]', HTMLElement).dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
}

it("colors are picked with a click or the arrow keys, around the ends", () => {
  const change = vi.fn();
  mount(() => <TracingColorPicker value={0} onChange={change} />);
  expect([radio("Blue").getAttribute("aria-checked"), radio("Blue").tabIndex, radio("Green").tabIndex]).toEqual(["true", 0, -1]);
  click(radio("Brown"));
  expect(press("ArrowUp")).toBe(false);
  expect(document.activeElement).toBe(radio("Glitter gold"));
  press("ArrowRight");
  expect(press("Enter")).toBe(true);
  expect(change.mock.calls).toEqual([[4], [6], [1]]);
});

it("locked cursors cannot be picked, and the keys pass over them", () => {
  const change = vi.fn();
  const options: CursorOption[] = [{ id: "pencil", locked: false }, { id: "wand", locked: true }, { id: "snake", locked: false }];
  mount(() => <TracingCursorPicker options={options} value="pencil" color={3} onChange={change} />);
  click(radio("Magic wand, locked"));
  expect(change).not.toHaveBeenCalled();
  expect([radio("Magic wand, locked").title, radio("Snake").title]).toEqual(["Trace well to unlock!", "Snake"]);
  expect(document.body.textContent).toContain("Trace well to unlock!");
  press("ArrowDown");
  expect(change.mock.calls).toEqual([["snake"]]);
  expect(document.activeElement).toBe(radio("Snake"));
});

it("there is no hint when nothing is locked", () => {
  mount(() => <TracingCursorPicker options={[{ id: "pencil", locked: false }]} />);
  expect(document.body.textContent.trim()).toBe("");
});
