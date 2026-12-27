import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fixtures, type LiteModule, type StickerLink } from "../../../../contract/index";
import { mount, stubBrowser, unmountAll } from "../../../../ui/overlay/testing";
import { OverlayContainer } from "../../../../ui/overlay-container/overlay-container";
import { stickerToRaw } from "../state";
import { Stickers } from "../stickers";
import { EDITOR_EMBED_TAGS } from "../embed/tags";
import { createBoard, sprite } from "../testing";
import { LinkPicker } from "./link-picker";
import { createStickerLinks, hasLinks, linkedStickerOf, openPicker, setLink } from "./state";

const id = (end: string): string => `00000000-0000-4000-8000-0000000000${end}`;
const module = (n: number, kind: LiteModule["kind"]): LiteModule => ({ id: id(`a${n}`), stable_id: id(`b${n}`), kind, is_complete: false });
const MODULES = [module(0, "Cover"), module(1, "Memory"), module(2, "Poster")];
const jig = { ...fixtures.jigResponse, jigData: { ...fixtures.jigResponse.jigData, modules: MODULES } };

beforeEach(stubBrowser);
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

function open(link?: StickerLink, hidden: "OnClick" | null = null) {
  const saved = sprite({ hidden: hidden === null ? null : { OnClick: "Appear" }, ...(link === undefined ? {} : { link }) });
  const { stickers, calls } = createBoard([{ Sprite: saved }]);
  const links = createStickerLinks({ jigId: id("c0") }, id("a0"), { jig });
  const item = stickers.list.get()[0];
  const sticker = item === undefined ? null : linkedStickerOf(item);
  if (links === null || item === undefined || sticker === null) throw new Error("no links");
  // The activities are given by hand.
  const refresh = vi.fn();
  const own = { ...links, refresh };
  mount(() => [<Stickers stickers={stickers} embedTags={EDITOR_EMBED_TAGS} options={{ animations: true, links: own }} />, <LinkPicker stickers={stickers} links={own} />, <OverlayContainer />]);
  flush();
  const all = (testId: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(`[data-testid="${testId}"]`)];
  const raw = () => stickerToRaw(item);
  return { stickers, sticker, links: own, calls, refresh, all, raw };
}

it("offers the other activities by their place in the JIG, and the end", () => {
  const { links, sticker, all, refresh } = open();
  expect(all("linkPicker")).toHaveLength(0);
  openPicker(links, sticker);
  flush();
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(all("linkPicker.activity").map((choice) => choice.textContent?.trim())).toEqual(["2. Memory Game", "3. Talking Poster"]);
  expect(all("linkPicker.finish")).toHaveLength(1);
  expect(all("linkPicker.remove")).toHaveLength(0);
});

it("saves the picked activity by its stable id, shows it on the sticker, and takes it away again", () => {
  const { links, sticker, all, raw, calls, stickers } = open();
  openPicker(links, sticker);
  flush();
  all("linkPicker.activity")[0]?.click();
  flush();
  expect(raw()).toMatchObject({ Sprite: { link: { Module: id("b1") }, hover_animation: "Grow" } });
  expect(calls).toEqual(["save 1"]);
  expect(all("linkPicker")).toHaveLength(0);
  expect(all("board.linkBadge")[0]?.textContent).toContain("2. Memory Game");
  expect(hasLinks(stickers)).toBe(true);
  openPicker(links, sticker);
  flush();
  all("linkPicker.remove")[0]?.click();
  flush();
  expect("Sprite" in raw() && "link" in (raw() as { Sprite: object }).Sprite).toBe(false);
  expect(all("board.linkBadge")).toHaveLength(0);
});

it("a link takes the place of an effect on click, and keeps the hover effect that was chosen", () => {
  const { stickers, sticker, raw } = open(undefined, "OnClick");
  sticker.hoverAnimation.set("Tilt");
  setLink(stickers, sticker, "Finish");
  expect(raw()).toMatchObject({ Sprite: { link: "Finish", hidden: null, hover_animation: "Tilt" } });
});

it("a link to a deleted activity is called broken once the activities were loaded", () => {
  const { links, all } = open({ Module: id("ff") });
  expect(all("board.linkBadge")).toHaveLength(0);
  links.isFresh.set(true);
  flush();
  expect(all("board.linkBadge")[0]?.dataset["kind"]).toBe("Broken");
});

it("an asset that is no JIG has no links", () => {
  expect(createStickerLinks({ resourceId: id("c1") }, id("a0"), { jig })).toBeNull();
});
