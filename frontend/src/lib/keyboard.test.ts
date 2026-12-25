import { afterEach, describe, expect, it } from "vitest";
import { isDeleteKey, isMoveKey, keyEventFromDom, keyFromString, MOVE_AMOUNT_PX, MOVE_MULTIPLIER, translationFromKey } from "./keyboard";
import { EMPTY_RESIZE_INFO, setResizeInfo } from "./stage";

afterEach(() => setResizeInfo(EMPTY_RESIZE_INFO));

const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)";
const event = (key: string, init: Partial<KeyboardEvent> = {}) => ({ key, shiftKey: false, altKey: false, ctrlKey: false, metaKey: false, ...init });

describe("keyboard", () => {
  it("pins the nudge: 1 px, 10 px with Shift", () => {
    expect([MOVE_AMOUNT_PX, MOVE_MULTIPLIER]).toEqual([1, 10]);
  });

  it("reads a DOM event; Command counts as Ctrl", () => {
    expect(keyEventFromDom(event("a", { shiftKey: true, metaKey: true }), MAC)).toEqual({ is_osx: true, shift: true, alt: false, ctrl_cmd: true, key: { Other: "a" } });
    expect(keyEventFromDom(event("Delete", { ctrlKey: true, altKey: true }), "Windows NT 10.0")).toEqual({ is_osx: false, shift: false, alt: true, ctrl_cmd: true, key: "Delete" });
    expect(keyEventFromDom(event("a"), "Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X)").is_osx).toBe(true);
  });

  it("Delete deletes; Backspace only with Ctrl on macOS", () => {
    expect(isDeleteKey(keyEventFromDom(event("Delete"), ""))).toBe(true);
    expect(isDeleteKey(keyEventFromDom(event("Backspace", { ctrlKey: true }), MAC))).toBe(true);
    expect(isDeleteKey(keyEventFromDom(event("Backspace"), MAC))).toBe(false);
    expect(isDeleteKey(keyEventFromDom(event("Backspace", { ctrlKey: true }), ""))).toBe(false);
  });

  it("an arrow moves by one pixel of the current stage", () => {
    setResizeInfo({ ...EMPTY_RESIZE_INFO, width: 200, height: 100 });
    const moves = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "a"].map((key) => keyFromString(key));
    expect(moves.map(isMoveKey)).toEqual([true, true, true, true, false]);
    expect(moves.map((key) => translationFromKey(key).map((v) => v + 0))).toEqual([
      [-0.005, 0],
      [0.005, 0],
      [0, -0.01],
      [0, 0.01],
      [0, 0],
    ]);
  });
});
