import { flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Drag, dropZoneRef, MOVE_THRESHOLD } from "./drag";
import { EMPTY_RESIZE_INFO, setResizeInfo } from "./stage";

let under: Element | null = null;
beforeEach(() => {
  under = null;
  // jsdom has no layout: the test says what is under the pointer.
  Object.defineProperty(document, "elementFromPoint", { configurable: true, value: () => under });
});
afterEach(() => {
  Reflect.deleteProperty(document, "elementFromPoint");
  document.body.innerHTML = "";
});

const transform = (drag: Drag<unknown>): string => {
  flush();
  return drag.transformSignal();
};

describe("the start of a drag", () => {
  it("pins the threshold", () => {
    expect(MOVE_THRESHOLD).toBe(3);
  });

  it("starts when one axis has gone more than the threshold", () => {
    const drag = new Drag(100, 100, 10, 20, false, "data");
    expect(drag.update(103, 100)).toBeUndefined();
    expect(transform(drag)).toBe("none");
    const other = new Drag(100, 100, 10, 20, false, "data");
    expect(other.update(100, 104)).toBeUndefined();
    expect(transform(other)).toBe("translate(90px, 84px)");
  });

  it("adds up the distance from the start on every waiting move (PB-Q-shared-board-502)", () => {
    const drag = new Drag(100, 100, 0, 0, false, null);
    drag.update(102, 100);
    expect(transform(drag)).toBe("none");
    // The pointer is still 2 px away, but 2 + 2 is over the threshold.
    drag.update(102, 100);
    expect(transform(drag)).toBe("translate(102px, 100px)");
    // The first active move goes from the start point, so it counts the 2 px again.
    expect(drag.update(103, 100)).toEqual({ pos: { x: 105, y: 100 }, diff: { x: -3, y: 0 } });
    expect(drag.update(104, 101)).toEqual({ pos: { x: 106, y: 101 }, diff: { x: -1, y: -1 } });
    expect(transform(drag)).toBe("translate(106px, 101px)");
  });

  it("immediate: active at once, at the pointer minus the anchor, in whole pixels", () => {
    const drag = new Drag(50.9, 60.9, 5.7, 6.2, true, null);
    expect(transform(drag)).toBe("translate(45px, 54px)");
    expect(drag.update(51.5, 60)).toEqual({ pos: { x: 46, y: 54 }, diff: { x: -1, y: 0 } });
  });

  it("anchors on an element in stage pixels", () => {
    setResizeInfo({ ...EMPTY_RESIZE_INFO, scale: 1, x: 100, y: 50 });
    const element = document.createElement("div");
    element.getBoundingClientRect = () => ({ left: 130, top: 70 }) as DOMRect;
    // The element is at (30, 20) on the stage, so the anchor is (110, 60).
    const drag = Drag.newAnchorElementResize(140, 80, element, true, null);
    expect(transform(drag)).toBe("translate(30px, 20px)");
    setResizeInfo(EMPTY_RESIZE_INFO);
  });
});

describe("drop zones", () => {
  function zone(name: string, log: string[], accepts?: (hit: Element) => boolean): HTMLElement {
    const element = document.createElement("div");
    element.innerHTML = "<span></span>";
    document.body.append(element);
    dropZoneRef({
      onDragEnter: () => log.push(`enter ${name}`),
      onDragLeave: () => log.push(`leave ${name}`),
      onDrop: (data) => log.push(`drop ${name} ${data}`),
      ...(accepts === undefined ? {} : { accepts }),
    })(element);
    return element;
  }

  it("a child of the zone is the zone; crossing leaves the old one before it enters the new one", () => {
    const log: string[] = [];
    const [a, b] = [zone("a", log), zone("b", log)];
    const drag = new Drag(0, 0, 0, 0, false, null);
    under = a.firstElementChild;
    drag.update(1, 0);
    under = a;
    drag.update(1, 1);
    under = b;
    drag.update(1, 2);
    under = document.body;
    drag.update(1, 3);
    expect(log).toEqual(["enter a", "leave a", "enter b", "leave b"]);
  });

  it("a drop goes to the zone under the pointer, without a leave; elsewhere it goes nowhere", () => {
    const log: string[] = [];
    under = zone("a", log).firstElementChild;
    const drag = new Drag(0, 0, 0, 0, true, null);
    drag.triggerDropEvent(1, 1, "module");
    under = null;
    drag.triggerDropEvent(1, 1, "module");
    expect(log).toEqual(["enter a", "drop a module"]);
  });

  it("a cancelled drag leaves the zone it was on", () => {
    const log: string[] = [];
    under = zone("a", log);
    new Drag(0, 0, 0, 0, true, null).cancel();
    expect(log).toEqual(["enter a", "leave a"]);
  });

  it("a zone can refuse a point, which is then on the zone around it", () => {
    const log: string[] = [];
    const a = zone("a", log, (hit) => hit.tagName !== "SPAN");
    zone("around", log).append(a);
    const drag = new Drag(0, 0, 0, 0, true, null);
    under = a.firstElementChild;
    drag.update(1, 0);
    drag.triggerDropEvent(1, 0, "x");
    under = a;
    drag.update(2, 0);
    drag.triggerDropEvent(2, 0, "x");
    expect(log).toEqual(["enter around", "drop around x", "leave around", "enter a", "drop a x"]);
  });
});
