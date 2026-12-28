// Where a dragged row lands, when a press becomes a drag, and what ends it.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createReorder, DRAG_START_DISTANCE, dropPosition, SCROLL_EDGE, SCROLL_SPEED } from "./reorder";

const HEIGHT = 40;
const GAP = 10;
const box = (position: number): { left: number; top: number; width: number; height: number } => ({ left: 0, top: position * (HEIGHT + GAP), width: 100, height: HEIGHT });

it("pins the distances", () => {
  expect([DRAG_START_DISTANCE, SCROLL_EDGE, SCROLL_SPEED]).toEqual([6, 36, 10]);
});

describe("dropPosition", () => {
  const boxes = [0, 1, 2, 3].map(box);
  const at = (y: number, x = 50, sticky?: number): number | undefined => dropPosition(boxes, [0, 0, 0, 0], 1, sticky, { x, y }, [0, 1000])?.targetPosition;

  it("goes past a row at its middle", () => {
    expect([19, 20, 119, 120, 169, 170].map((y) => at(y))).toEqual([0, 1, 1, 2, 2, 3]);
  });

  it("is nowhere outside the list or its visible part", () => {
    expect([at(-1), at(191), at(50, -1), at(50, 101)]).toEqual([undefined, undefined, undefined, undefined]);
    expect(dropPosition(boxes, [0, 0, 0, 0], 1, undefined, { x: 50, y: 60 }, [0, 55])).toBeUndefined();
  });

  it("stays while the pointer is over the gap it opened", () => {
    expect(at(105, 50, 2)).toBe(2);
    expect(at(99, 50, 2)).toBe(1);
  });

  it("the others move by the row and one gap", () => {
    expect(dropPosition(boxes, [0, 0, 0, 0], 1, undefined, { x: 50, y: 180 }, [0, 1000])).toMatchObject({ top: 150, shift: 50 });
    expect(dropPosition(boxes, [0, 0, 0, 0], 1, undefined, { x: 50, y: 5 }, [0, 1000])).toMatchObject({ top: 0, shift: 50 });
  });
});

describe("the gesture", () => {
  let moves: [number, number][];
  let stop: () => void;
  let grip: HTMLElement;
  let reorder: ReturnType<typeof createReorder>;
  let press: (init?: PointerEventInit) => void;

  beforeEach(() => {
    vi.spyOn(window, "requestAnimationFrame").mockReturnValue(1);
    vi.spyOn(window, "cancelAnimationFrame").mockReturnValue(undefined);
    Object.defineProperty(document, "scrollingElement", { configurable: true, value: document.documentElement });
    // jsdom has no layout: this is the space left by the dragged first row.
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => DOMRect.fromRect(box(0)));
    moves = [];
    reorder = createReorder((from, to) => moves.push([from, to]));
    stop = reorder.listen();
    const list = document.body.appendChild(document.createElement("div"));
    const rows = [0, 1, 2].map((index) => {
      const element = list.appendChild(document.createElement("div"));
      element.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: box(index).top, width: 100, height: HEIGHT });
      const row = reorder.row(() => index + 1, () => true);
      row.attach(element);
      return row;
    });
    grip = document.createElement("button");
    grip.setPointerCapture = () => undefined;
    grip.releasePointerCapture = () => undefined;
    grip.hasPointerCapture = () => true;
    press = (init = {}) => rows[0]?.start(grip, new PointerEvent("pointerdown", { clientX: 50, clientY: 20, pointerId: 1, isPrimary: true, ...init }));
  });
  afterEach(() => {
    stop();
    document.body.innerHTML = "";
    Reflect.deleteProperty(document, "scrollingElement");
  });

  const send = (type: string, clientY: number, pointerId = 1): void => {
    window.dispatchEvent(new PointerEvent(type, { clientX: 50, clientY, pointerId, isPrimary: true }));
  };
  const lifted = (): boolean => document.querySelector("[inert]") !== null;

  it("starts also when the pointer cannot be captured", () => {
    grip.setPointerCapture = () => {
      throw new DOMException("no active pointer", "NotFoundError");
    };
    press();
    send("pointermove", 125);
    expect(lifted()).toBe(true);
  });

  it("starts after six pixels and gives the two places in the list", () => {
    press();
    send("pointermove", 25);
    expect(lifted()).toBe(false);
    send("pointermove", 26);
    expect(lifted()).toBe(true);
    send("pointermove", 125);
    send("pointerup", 125);
    expect(moves).toEqual([[1, 3]]);
    expect(lifted()).toBe(false);
  });

  it("the click that ends a drag reaches nothing; the next one does", () => {
    const click = vi.fn();
    document.body.addEventListener("click", click);
    press();
    send("pointermove", 125);
    send("pointerup", 125);
    document.body.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
    expect(click).not.toHaveBeenCalled();
    document.body.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
    expect(click).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["Escape", () => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))],
    ["the window losing the focus", () => window.dispatchEvent(new Event("blur"))],
    ["the pointer going away", () => send("pointercancel", 125)],
    ["a list that is disabled", () => reorder.setDisabled(true)],
  ])("%s cancels it", (_name, end) => {
    press();
    send("pointermove", 125);
    expect(lifted()).toBe(true);
    end();
    expect(lifted()).toBe(false);
    send("pointerup", 125);
    expect(moves).toEqual([]);
  });

  it("takes only the primary button of the primary pointer, and only its own pointer", () => {
    press({ button: 2 });
    press({ isPrimary: false });
    send("pointermove", 125);
    expect(lifted()).toBe(false);
    press();
    send("pointermove", 125, 2);
    expect(lifted()).toBe(false);
  });
});
