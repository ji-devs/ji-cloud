import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { OverlayContainer } from "../../../../../../ui/overlay-container/overlay-container";
import { setLayer } from "../../../../../systems/backgrounds/actions";
import { selectIndex } from "../../../../../systems/stickers/actions";
import { createTestBase } from "../testing";
import { Main, MainBackground } from "./main";

vi.mock("../../../../../../lib/audio/mixer");

let disposers: (() => void)[] = [];
beforeEach(() => vi.stubGlobal("ResizeObserver", class { observe(): void {} disconnect(): void {} }));
afterEach(() => {
  for (const dispose of disposers) dispose();
  disposers = [];
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

it("draws its own grid before the stickers, and the layers of the background apart from them", () => {
  const { base } = createTestBase();
  const main = document.createElement("div");
  const bg = document.createElement("div");
  document.body.append(bg, main);
  disposers = [render(() => <MainBackground base={base} />, bg), render(() => <Main base={base} />, main)];
  setLayer(base.backgrounds, "One", { Color: { r: 255, g: 0, b: 0, a: 255 } });
  flush();
  const drawn = [...main.querySelectorAll("[data-path], [data-testid='board.sticker']")].map((element) => element.getAttribute("data-path") ?? "sticker");
  expect(drawn).toEqual(["jig/play/design-grid.svg", "sticker"]);
  expect(bg.querySelector('[style*="background-color"]')).not.toBeNull();
  expect(main.querySelector('[style*="background-color"]')).toBeNull();
});

it("offers no animations in a sticker's menu", () => {
  const { base } = createTestBase();
  disposers = [render(() => [<Main base={base} />, <OverlayContainer />], document.body)];
  selectIndex(base.stickers, 0);
  const [sticker] = base.stickers.list.get();
  if (sticker?.kind !== "Text") throw new Error("no text");
  sticker.text.transform.menuPos.set([1, 2]);
  flush();
  const shown = [...document.querySelectorAll<HTMLElement>('[data-testid="board.menuLine"]')].filter(({ style }) => style.display !== "none").map((line) => line.dataset["icon"]);
  expect(shown.length).toBeGreaterThan(0);
  expect(shown).not.toContain("animations");
});
