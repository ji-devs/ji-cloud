import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { addText, selectIndex } from "../../../../../../systems/stickers/actions";
import { OverlayContainer } from "../../../../../../../ui/overlay-container/overlay-container";
import { setLayer } from "../../../../../../systems/backgrounds/actions";
import { createTestBase } from "../../../testing";
import { MainCoverPoster, MainCoverPosterBackground } from "./main-cover-poster";

beforeEach(() => vi.stubGlobal("ResizeObserver", class { observe(): void {} disconnect(): void {} }));
afterEach(() => {
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

it("draws the grid over the board's stickers, and the layers of the background apart from them", () => {
  const { base } = createTestBase();
  const main = document.createElement("div");
  const bg = document.createElement("div");
  document.body.append(bg, main);
  const disposers = [render(() => <MainCoverPosterBackground base={base} />, bg), render(() => <MainCoverPoster base={base} />, main)];
  flush();
  const count = (testId: string): number => main.querySelectorAll(`[data-testid="${testId}"]`).length;
  expect(main.querySelector("[data-path]")?.getAttribute("data-path")).toBe("jig/play/design-grid-jig.svg");
  const before = count("board.sticker");
  expect(before).toBe(1);
  addText(base.stickers, "{}");
  setLayer(base.backgrounds, "One", { Color: { r: 255, g: 0, b: 0, a: 255 } });
  flush();
  expect(count("board.sticker")).toBe(2);
  expect(bg.querySelector<HTMLElement>('[style*="background-color"]')).not.toBeNull();
  expect(main.querySelector('[style*="background-color"]')).toBeNull();
  for (const dispose of disposers) dispose();
});

it("offers the animations in a sticker's menu", () => {
  const { base } = createTestBase();
  const dispose = render(() => [<MainCoverPoster base={base} />, <OverlayContainer />], document.body);
  selectIndex(base.stickers, 0);
  const [sticker] = base.stickers.list.get();
  if (sticker?.kind !== "Text") throw new Error("no text");
  sticker.text.transform.menuPos.set([1, 2]);
  flush();
  const line = document.querySelector<HTMLElement>('[data-testid="board.menuLine"][data-icon="animations"]');
  expect(line).not.toBeNull();
  expect(line?.style.display).not.toBe("none");
  dispose();
});
