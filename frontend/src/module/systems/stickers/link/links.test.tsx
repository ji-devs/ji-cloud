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
import { SoundPopup } from "./sound-popup";
import { createStickerLinks, hasLinks, linkedStickerOf, openPicker, setLink, setSound } from "./state";

const id = (end: string): string => `00000000-0000-4000-8000-0000000000${end}`;
const module = (n: number, kind: LiteModule["kind"]): LiteModule => ({ id: id(`a${n}`), stable_id: id(`b${n}`), kind, is_complete: false });
const MODULES = [module(0, "Cover"), module(1, "Memory"), module(2, "Poster")];
const jig = { ...fixtures.jigResponse, jigData: { ...fixtures.jigResponse.jigData, modules: MODULES } };

const { uploadAudio, recorder } = vi.hoisted(() => ({ uploadAudio: vi.fn(), recorder: { start: vi.fn(), stop: vi.fn(), close: vi.fn() } }));
vi.mock("../../../../lib/audio-upload", () => ({ uploadAudio }));
vi.mock("../../audio-input/recorder", () => ({ createAudioRecorder: () => recorder }));
const AUDIO = { id: id("d1"), lib: "User" } as const;

beforeEach(() => {
  stubBrowser();
  uploadAudio.mockReset().mockResolvedValue({ ok: true, value: AUDIO.id });
  recorder.start.mockReset().mockResolvedValue(undefined);
  recorder.stop.mockReset().mockResolvedValue(new File(["x"], ""));
});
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
  mount(() => [<Stickers stickers={stickers} embedTags={EDITOR_EMBED_TAGS} options={{ animations: true, links: own }} />, <LinkPicker stickers={stickers} links={own} />, <SoundPopup stickers={stickers} links={own} />, <OverlayContainer />]);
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

/** The one button of the recorder, which has to say `label`. */
function pressAction(label: string): void {
  flush();
  const action = document.querySelector<HTMLElement>('[data-testid="soundPopup"] [data-slot="main-action"] [data-component="AudioInputAction"]');
  if (action?.textContent?.includes(label) !== true) throw new Error(`no ${label}`);
  action.click();
  flush();
}

it("records a sound for a sticker, says so on its badge, and takes it away again", async () => {
  const { links, sticker, all, raw, stickers } = open();
  links.voicing.set(sticker);
  flush();
  pressAction("Record");
  await vi.waitFor(() => pressAction("Stop"));
  await vi.waitFor(() => expect(raw()).toMatchObject({ Sprite: { audio: AUDIO, hover_animation: "Grow" } }));
  flush();
  expect(all("board.linkBadge")[0]?.textContent).toContain("Sound");
  expect(hasLinks(stickers)).toBe(false);
  all("audioInput.delete")[0]?.click();
  flush();
  expect("audio" in (raw() as { Sprite: object }).Sprite).toBe(false);
  expect(all("board.linkBadge")).toHaveLength(0);
  all("soundPopup.done")[0]?.click();
  flush();
  expect(all("soundPopup")).toHaveLength(0);
});

it("keeps a recording that is still going when the popup closes", async () => {
  const { links, sticker, all, raw } = open("Finish");
  links.voicing.set(sticker);
  flush();
  pressAction("Record");
  await vi.waitFor(() => { flush(); expect(all("soundPopup")[0]?.textContent).toContain("Stop"); });
  links.voicing.set(null);
  flush();
  await vi.waitFor(() => expect(raw()).toMatchObject({ Sprite: { link: "Finish", audio: AUDIO } }));
});

it("says in the popup that there is no microphone, until they choose to upload", async () => {
  recorder.start.mockRejectedValue(new Error("no"));
  const { links, sticker, all } = open();
  links.voicing.set(sticker);
  const problem = () => { flush(); return all("soundPopup")[0]?.querySelector('[role="alert"]')?.textContent; };
  pressAction("Record");
  await vi.waitFor(() => expect(problem()).toContain("microphone"));
  document.querySelector<HTMLElement>('[data-testid="soundPopup"] input[value="Upload"], [data-testid="soundPopup"] label:last-of-type')?.click();
  expect(problem()).toBe("");
});

it.each<[StickerLink | undefined, string]>([
  [undefined, "Students hear it when they click."],
  [{ Module: id("b1") }, "then the activity opens"],
  ["Finish", "then the JIG ends"],
  [{ Module: id("ff") }, "Students hear it when they click."],
])("tells what comes after the sound of a sticker with the link %o", (link, hint) => {
  const { links, sticker, all } = open(link);
  links.isFresh.set(true);
  links.voicing.set(sticker);
  flush();
  expect(all("soundPopup")[0]?.textContent).toContain(hint);
});

it("a sound and an effect on click go together", () => {
  const { stickers, sticker, raw } = open(undefined, "OnClick");
  setSound(stickers, sticker, AUDIO);
  expect(raw()).toMatchObject({ Sprite: { audio: AUDIO, hidden: { OnClick: "Appear" }, hover_animation: null } });
});
