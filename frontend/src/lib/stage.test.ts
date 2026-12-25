import { render } from "@solidjs/web";
import { createEffect, createRoot, flush, onSettled } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  computeResizeInfo,
  EMPTY_RESIZE_INFO,
  fullSize,
  getElementPosPx,
  getElementPosRem,
  getFixedPosPx,
  getFullSizePx,
  getPosDenormalized,
  getPosNormalized,
  getPosPx,
  getPosRem,
  getPxDenormalized,
  getPxNormalized,
  getResizeInfo,
  getSizeDenormalized,
  getSizeFull,
  getSizePx,
  getSizeRem,
  resizeInfo,
  setResizeInfo,
  setResizeOnDocumentRoot,
  STAGE_EDIT,
  STAGE_LEGACY,
  STAGE_PLAYER,
  startResizer,
  type ResizeInfo,
} from "./stage";

describe("computeResizeInfo (scale and offsets)", () => {
  it("a wider box letterboxes left and right; the scale follows the height", () => {
    const info = computeResizeInfo({ x: 10, y: 20, width: 2000, height: 540 }, STAGE_PLAYER);
    expect(info).toEqual({
      scale: 0.5,
      x: 10 + (2000 - 960) / 2,
      y: 20,
      width: 960,
      height: 540,
      contentX: 0,
      contentY: 0,
      contentWidth: 960,
      contentHeight: 540,
    });
  });

  it("a taller box letterboxes top and bottom; the scale follows the width", () => {
    const info = computeResizeInfo({ x: 0, y: 0, width: 1024, height: 1000 }, STAGE_LEGACY);
    expect(info.scale).toBe(1);
    expect(info.width).toBe(1024);
    expect(info.height).toBe(768);
    expect(info.y).toBe((1000 - 768) / 2);
  });

  it("an exact 16:9 box takes the else branch (ratio not greater)", () => {
    const info = computeResizeInfo({ x: 0, y: 0, width: 3840, height: 2160 }, STAGE_EDIT);
    expect(info.scale).toBe(2);
    expect([info.x, info.y]).toEqual([0, 0]);
  });

  it("padding shrinks the content box and offsets it", () => {
    const stage = { ...STAGE_PLAYER, paddingX: 10, paddingY: 5 };
    const info = computeResizeInfo({ x: 0, y: 0, width: 1920, height: 1080 }, stage);
    expect([info.contentX, info.contentY, info.contentWidth, info.contentHeight]).toEqual([10, 5, 1900, 1070]);
  });

  it("an empty box yields the all-zero info (0/0 is NaN, so the else branch runs)", () => {
    expect(computeResizeInfo({ x: 0, y: 0, width: 0, height: 0 }, STAGE_PLAYER)).toEqual(EMPTY_RESIZE_INFO);
  });
});

describe("the CSS variables and the 1px root font size", () => {
  afterEach(() => {
    document.documentElement.removeAttribute("style");
  });

  it("writes the root font-size as the scale in px and every resize variable by its old name", () => {
    const info = computeResizeInfo({ x: 5, y: 7, width: 960, height: 1000 }, STAGE_PLAYER);
    setResizeOnDocumentRoot(info);
    const style = document.documentElement.style;
    expect(style.getPropertyValue("font-size")).toBe(`${info.scale}px`);
    expect(style.getPropertyValue("--scale")).toBe(`${info.scale}`);
    expect(style.getPropertyValue("--x")).toBe("5px");
    expect(style.getPropertyValue("--y")).toBe(`${info.y}px`);
    expect(style.getPropertyValue("--width")).toBe("960px");
    expect(style.getPropertyValue("--height")).toBe("540px");
    expect(style.getPropertyValue("--content-x")).toBe("0px");
    expect(style.getPropertyValue("--content-y")).toBe("0px");
    expect(style.getPropertyValue("--content-width")).toBe("960px");
    expect(style.getPropertyValue("--content-height")).toBe("540px");
    expect(style.getPropertyValue("transform")).toBe("");
  });
});

describe("startResizer", () => {
  type Observed = { callback: () => void; disconnected: boolean };
  function fakeObserver(): Observed[] {
    const created: Observed[] = [];
    vi.stubGlobal(
      "ResizeObserver",
      class {
        private readonly entry: Observed;
        constructor(callback: () => void) {
          this.entry = { callback, disconnected: false };
          created.push(this.entry);
        }
        observe(): void {}
        disconnect(): void {
          this.entry.disconnected = true;
        }
      },
    );
    return created;
  }
  function canvasWith(rect: () => { x: number; y: number; width: number; height: number }): HTMLElement {
    const canvas = document.createElement("div");
    canvas.getBoundingClientRect = () => DOMRect.fromRect(rect());
    return canvas;
  }

  it("measures at once, reports only changes, and stops on cancel", () => {
    const observers = fakeObserver();
    let rect = { x: 0, y: 0, width: 1920, height: 1080 };
    const seen: ResizeInfo[] = [];
    const cancel = startResizer({ canvas: canvasWith(() => rect), stage: STAGE_PLAYER }, (info) => seen.push(info));
    expect(seen.map((i) => i.scale)).toEqual([1]);
    observers[0]?.callback();
    expect(seen).toHaveLength(1);
    rect = { x: 0, y: 0, width: 960, height: 540 };
    observers[0]?.callback();
    expect(seen.map((i) => i.scale)).toEqual([1, 0.5]);
    cancel();
    expect(observers[0]?.disconnected).toBe(true);
  });

  it("does not report a first measurement of an empty canvas (it equals the initial all-zero info)", () => {
    fakeObserver();
    const seen: ResizeInfo[] = [];
    startResizer({ canvas: canvasWith(() => ({ x: 0, y: 0, width: 0, height: 0 })), stage: STAGE_EDIT }, (i) => seen.push(i));
    expect(seen).toEqual([]);
  });
});

describe("the shared ResizeInfo", () => {
  it("getResizeInfo sees a write at once; the reactive read after flush", () => {
    const next = computeResizeInfo({ x: 0, y: 0, width: 960, height: 540 }, STAGE_PLAYER);
    const scales: number[] = [];
    const dispose = createRoot((dispose) => {
      createEffect(
        () => resizeInfo().scale,
        (scale) => {
          scales.push(scale);
        },
      );
      return dispose;
    });
    flush();
    setResizeInfo(next);
    expect(getResizeInfo()).toBe(next);
    flush();
    expect(scales.at(-1)).toBe(0.5);
    dispose();
    setResizeInfo(EMPTY_RESIZE_INFO);
  });
});

describe("coordinate conversions (resize.rs)", () => {
  // A 1920x1080 stage shown at half size, 100px from the left and 50px from the top, with 10/20 padding.
  const info: ResizeInfo = {
    scale: 0.5,
    x: 100,
    y: 50,
    width: 960,
    height: 540,
    contentX: 10,
    contentY: 20,
    contentWidth: 940,
    contentHeight: 500,
  };

  it("normalize and denormalize positions", () => {
    expect(getPxNormalized(info, 480, 135)).toEqual([0.5, 0.25]);
    expect(getPxDenormalized(info, 0.5, 0.25)).toEqual([480, 135]);
    expect(getPosDenormalized(info, 0.5, 0.25)).toEqual([480, 135]);
    expect(getPosPx(info, 590, 205)).toEqual([480, 135]);
    expect(getFixedPosPx(info, 480, 135)).toEqual([590, 205]);
    expect(getPosNormalized(info, 590, 205)).toEqual([0.5, 0.25]);
    // Round trip: absolute -> normalized -> stage px -> absolute.
    const [nx, ny] = getPosNormalized(info, 333, 444);
    const [px, py] = getPxDenormalized(info, nx, ny);
    const [ax, ay] = getFixedPosPx(info, px, py);
    expect(ax).toBeCloseTo(333, 9);
    expect(ay).toBeCloseTo(444, 9);
  });

  it("sizes in px, rem and normalized units", () => {
    expect(fullSize(info)).toEqual([1920, 1080]);
    expect(getSizeRem(info, 100, 50)).toEqual([200, 100]);
    expect(getSizePx(info, 200, 100)).toEqual([100, 50]);
    expect(getSizeFull(info, 0.5, 0.25)).toEqual([960, 270]);
    expect(getSizeDenormalized(info, 0.5, 0.25)).toEqual([480, 135]);
    expect(getFullSizePx(info)).toEqual([960, 540]);
    expect(getPosRem(info, 590, 205)).toEqual([960, 270]);
  });

  it("element positions come from the bounding rect's top-left corner", () => {
    const el = document.createElement("div");
    el.getBoundingClientRect = () => DOMRect.fromRect({ x: 590, y: 205, width: 10, height: 10 });
    expect(getElementPosPx(info, el)).toEqual([480, 135]);
    expect(getElementPosRem(info, el)).toEqual([960, 270]);
  });
});

describe("starting the resizer while a component renders", () => {
  function stubObserver(): void {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe(): void {}
        disconnect(): void {}
      },
    );
  }
  const canvas = (): HTMLElement => {
    const el = document.createElement("div");
    el.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, width: 960, height: 540 });
    return el;
  };

  function mount(component: () => HTMLElement): { container: HTMLElement; dispose: () => void } {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const dispose = render(component, container);
    flush();
    return { container, dispose };
  }

  afterEach(() => {
    setResizeInfo(EMPTY_RESIZE_INFO);
    document.documentElement.removeAttribute("style");
    document.body.innerHTML = "";
  });

  it("the idiom: start it in onSettled on the mounted canvas and return its cancel", () => {
    let disconnects = 0;
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe(): void {}
        disconnect(): void {
          disconnects++;
        }
      },
    );
    let measuredConnected: boolean | undefined;
    function Stage(): HTMLElement {
      const el = canvas();
      onSettled(() => {
        measuredConnected = el.isConnected;
        return startResizer({ canvas: el, stage: STAGE_PLAYER }, (info) => {
          setResizeOnDocumentRoot(info);
          setResizeInfo(info);
        });
      });
      return el;
    }
    const { dispose } = mount(Stage);
    flush();
    expect(measuredConnected).toBe(true);
    expect(getResizeInfo().scale).toBe(0.5);
    expect(resizeInfo().scale).toBe(0.5);
    expect(document.documentElement.style.getPropertyValue("font-size")).toBe("0.5px");
    dispose();
    expect(disconnects).toBe(1);
  });

  it("starting it in the component body is rejected by Solid's dev guard (REACTIVE_WRITE_IN_OWNED_SCOPE)", () => {
    stubObserver();
    function EagerStage(): HTMLElement {
      const el = canvas();
      startResizer({ canvas: el, stage: STAGE_PLAYER }, (info) => setResizeInfo(info));
      return el;
    }
    expect(() => mount(EagerStage)).toThrow(/REACTIVE_WRITE_IN_OWNED_SCOPE|owned scope/i);
  });
});
