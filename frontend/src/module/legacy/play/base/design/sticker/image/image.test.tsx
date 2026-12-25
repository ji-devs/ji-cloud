import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { LegacyDesignSticker } from "../../../../../../../contract/index";
import { computeResizeInfo, EMPTY_RESIZE_INFO, setResizeInfo, STAGE_LEGACY } from "../../../../../../../lib/stage";
import { mount, unmountAll } from "../../../../../../../ui/overlay/testing";
import { allowStageClick, clickStage } from "../../../actions";
import type { Base } from "../../../state";
import { baseWith, byTestId, listenToSounds, slideWith, sticker, type Sound } from "../../../testing";
import { StickerView } from "../sticker";
import { createSticker } from "../state";

vi.mock(import("../../../../../../../lib/audio"), { spy: true });

let sounds: Sound[] = [];
beforeEach(() => {
  vi.useFakeTimers();
  sounds = listenToSounds();
  setResizeInfo(computeResizeInfo({ x: 0, y: 0, width: 1024, height: 768 }, STAGE_LEGACY));
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 100, 100));
});
afterEach(() => {
  unmountAll();
  setResizeInfo(EMPTY_RESIZE_INFO);
  vi.useRealTimers();
});

function show(...raws: LegacyDesignSticker[]): Base {
  const base = baseWith(slideWith(undefined, raws));
  allowStageClick(base);
  const stickers = raws.map((raw) => createSticker(base, raw));
  mount(() => <>{stickers.map((shown) => <StickerView sticker={shown} />)}</>);
  return base;
}
const images = (): HTMLImageElement[] => byTestId("legacy.sticker", HTMLImageElement);
function load(image: HTMLImageElement | undefined, width = 200, height = 80): void {
  if (image === undefined) throw new Error("no picture");
  Object.defineProperties(image, { naturalWidth: { value: width }, naturalHeight: { value: height } });
  image.dispatchEvent(new Event("load"));
  flush();
}
function click(base: Base): string {
  clickStage(base, { x: 50, y: 50 });
  flush();
  vi.runAllTimers();
  return byTestId("legacy.sticker", HTMLElement)
    .map(({ style }) => style.opacity)
    .join();
}
const text = (html: string, overrides: Partial<LegacyDesignSticker> = {}): LegacyDesignSticker => sticker({ filename: "", kind: { text: html }, ...overrides });

it.each<[string, Partial<LegacyDesignSticker>, string[]]>([
  ["its own size", {}, ["200rem", "80rem"]],
  ["the saved size", { override_size: [30, 40] }, ["30rem", "40rem"]],
  ["half its size when it is the picture of a text", { kind: { text: "<p>a</p>" } }, ["100rem", "40rem"]],
])("a picture has %s once it is here", (_name, raw, size) => {
  show(sticker(raw));
  load(images()[0]);
  expect([images()[0]?.style.width, images()[0]?.style.height]).toEqual(size);
});

it("a text shows its first element, with rem for every px", () => {
  show(text('<p style="font-size: 12px">9px</p><p>b</p>'));
  const [shown] = byTestId("legacy.sticker", HTMLElement);
  expect(shown?.innerHTML).toBe('<p style="font-size: 12rem">9rem</p>');
  expect([shown?.style.width, shown?.style.cursor]).toEqual(["0px", "initial"]);
});

it("toggles once or always, and starts its sound with each toggle", () => {
  const once = show(text("<p>a</p>", { hide_toggle: "once", audio_filename: "a.mp3" }));
  expect([click(once), click(once)]).toEqual(["0", "0"]);
  expect(sounds.map(({ file }) => file)).toEqual(["a.mp3"]);
  unmountAll();
  const always = show(text("<p>a</p>", { hide: true, hide_toggle: "always", audio_filename: "b.mp3" }));
  expect([click(always), click(always), click(always)]).toEqual(["1", "0", "1"]);
  expect(sounds).toHaveLength(4);
});

it("a sticker with a sound and no toggle shows the pointer and stays silent", () => {
  const base = show(text("<p>a</p>", { audio_filename: "a.mp3" }));
  expect(byTestId("legacy.sticker", HTMLElement)[0]?.style.cursor).toBe("pointer");
  expect(click(base)).toBe("1");
  expect(sounds).toHaveLength(0);
});

it("of two stickers on one point the one that was here last takes the click, a picture not before it is", () => {
  const raw = sticker({ hide_toggle: "always" });
  const base = show(raw, raw);
  expect(click(base)).toBe("1,1");
  const [first, second] = images();
  load(second);
  load(first);
  expect(click(base)).toBe("0,1");
});

it("a click beside the sticker does nothing", () => {
  const base = show(text("<p>a</p>", { hide_toggle: "always" }));
  clickStage(base, { x: 101, y: 50 });
  flush();
  expect(byTestId("legacy.sticker", HTMLElement)[0]?.style.opacity).toBe("1");
});
