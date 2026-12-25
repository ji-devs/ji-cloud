// The JIG player direction setting (shared/rust TextDirection and the asset player's use of it, entry/asset/play/src/jig).
import { describe, expect, it } from "vitest";
import {
  arrowNavigation,
  DEFAULT_TEXT_DIRECTION,
  initialPlayerDirection,
  isRtl,
  loadedPlayerDirection,
} from "./direction";

describe("TextDirection", () => {
  it("default ltr; is_rtl", () => {
    expect(DEFAULT_TEXT_DIRECTION).toBe("ltr");
    expect([isRtl("ltr"), isRtl("rtl")]).toEqual([false, true]);
  });
});

describe("player direction", () => {
  it("before load: the URL value, else the default", () => {
    expect(initialPlayerDirection(undefined)).toBe("ltr");
    expect(initialPlayerDirection("rtl")).toBe("rtl");
  });

  it("after load: the URL value always wins over the JIG's setting", () => {
    expect(loadedPlayerDirection(undefined, "rtl")).toBe("rtl");
    expect(loadedPlayerDirection("ltr", "rtl")).toBe("ltr");
    expect(loadedPlayerDirection("rtl", "ltr")).toBe("rtl");
  });

  it("arrow keys follow the JIG's direction; other keys do nothing", () => {
    expect(arrowNavigation("ltr", "ArrowLeft")).toBe("back");
    expect(arrowNavigation("ltr", "ArrowRight")).toBe("forward");
    expect(arrowNavigation("rtl", "ArrowLeft")).toBe("forward");
    expect(arrowNavigation("rtl", "ArrowRight")).toBe("back");
    expect(arrowNavigation("ltr", "ArrowUp")).toBeUndefined();
    expect(arrowNavigation("rtl", { Other: "a" })).toBeUndefined();
  });

  it("before the JIG has loaded no arrow key does anything", () => {
    expect(arrowNavigation(undefined, "ArrowLeft")).toBeUndefined();
    expect(arrowNavigation(undefined, "ArrowRight")).toBeUndefined();
  });

  it("PB-Q-asset-play-03: the URL override mirrors the bar but does not change the arrow keys", () => {
    const jig = "ltr";
    const shown = loadedPlayerDirection("rtl", jig);
    expect(shown).toBe("rtl");
    expect(arrowNavigation(jig, "ArrowRight")).toBe("forward");
  });
});
