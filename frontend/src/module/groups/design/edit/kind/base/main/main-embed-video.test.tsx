import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { OverlayContainer } from "../../../../../../../ui/overlay-container/overlay-container";
import { mount, stubBrowser, unmountAll } from "../../../../../../../ui/overlay/testing";
import { addEmbed, selectIndex } from "../../../../../../systems/stickers/actions";
import { createTestBase } from "../../../testing";
import { MainEmbedVideo, MainEmbedVideoBackground } from "./main-embed-video";

beforeEach(stubBrowser);
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

it("shows an embed with its picture and the play button, under the grid", () => {
  const { base } = createTestBase();
  addEmbed(base.stickers, { Youtube: { url: "UQosz5VNsjY", start_at: null, end_at: null, captions: false, muted: false, autoplay: false, done_action: null } });
  const { container } = mount(() => <MainEmbedVideo base={base} />);
  expect(container.querySelector("[data-path]")?.getAttribute("data-path")).toBe("jig/play/design-grid-jig.svg");
  expect(container.querySelector('[data-testid="board.embedThumbnail"][data-component="VideoYoutubeThumbnail"]')).not.toBeNull();
  expect(container.querySelector('[data-testid="board.embedPlay"]')).not.toBeNull();
});

it("offers no animations in a sticker's menu", () => {
  const { base } = createTestBase();
  mount(() => [<MainEmbedVideo base={base} />, <OverlayContainer />]);
  selectIndex(base.stickers, 0);
  const [sticker] = base.stickers.list.get();
  if (sticker?.kind !== "Text") throw new Error("no text");
  sticker.text.transform.menuPos.set([1, 2]);
  flush();
  const lines = [...document.querySelectorAll<HTMLElement>('[data-testid="board.menuLine"]')];
  expect(lines.length).toBeGreaterThan(0);
  expect(lines.filter((line) => line.dataset["icon"] === "animations" && line.style.display !== "none")).toEqual([]);
});

it("draws the background apart from the stickers", () => {
  const { base } = createTestBase();
  base.backgrounds.layer1.set({ Color: { r: 255, g: 0, b: 0, a: 255 } });
  const { container } = mount(() => <MainEmbedVideoBackground base={base} />);
  expect(container.querySelector('[style*="background-color"]')).not.toBeNull();
});
