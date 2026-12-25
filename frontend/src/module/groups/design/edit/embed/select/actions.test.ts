import { expect, it } from "vitest";
import type { EmbedHost } from "../../../../../../contract/index";
import { createMutable } from "../../../../../../lib/mutable";
import { EMBED_URL_PARSERS, embedHostToRaw } from "../../../../../systems/stickers/embed/types/types";
import { createEmbedBoard, VIDEO_ID, youtube } from "../testing";
import { deleteEmbed, setClip, setLink, setTime, toggleHost } from "./actions";
import { createEmbedSelect, EMBED_SELECT_ALL, EMBED_SELECT_VIDEO_ONLY, type EmbedHostType } from "./state";

const DOC = "2PACX-1vRrrIu56i3JhBHBGDsiWfBNwJT5mMpy4Cv45rxa_jt9qMJvMFSldyeEboMXYaniqNfAdU93rUhVKXQL";
const OTHER_DOC = "2PACX-1vQJ_SKKAS4a6sZ8Qyb7SQk1EzXinWx00EBmDciSVTgNoOiYtRCKa3Gifgvfp715PgawB6q_tTc3E5u-";
const FORM = "1FAIpQLSeTmw5QSosWr6GoE93EPIXsAdzTnnMzRpQMT9XBawEUJVD_SA";
/** For each host of the picker: two links, and the saved form of one. */
const LINKS: Readonly<Record<EmbedHostType, readonly [string, string, (url: string) => EmbedHost]>> = {
  Youtube: [VIDEO_ID, "https://youtu.be/7BvLp4VdW1A", (url) => youtube({ url })],
  Vimeo: ["317852618", "https://vimeo.com/1", (url) => ({ Vimeo: { url, start_at: null, end_at: null, captions: false, muted: false, autoplay: false, done_action: null } })],
  GoogleDoc: [DOC, OTHER_DOC, (url) => ({ GoogleDoc: { url } })],
  GoogleForm: [FORM, `https://docs.google.com/forms/d/e/${FORM}/viewform`, (url) => ({ GoogleForm: { url } })],
  GoogleSheet: [DOC, OTHER_DOC, (url) => ({ GoogleSheet: { url } })],
  GoogleSlide: [DOC, OTHER_DOC, (url) => ({ GoogleSlide: { url } })],
  Quizlet: ["603057919", "https://quizlet.com/603057918", (url) => ({ Quizlet: { url } })],
  Thinglink: ["1460006433054523395", "1460006433054523396", (url) => ({ Thinglink: { url } })],
};

function pick(...hosts: readonly EmbedHost[]) {
  const board = createEmbedBoard(...hosts);
  const state = createEmbedSelect(EMBED_SELECT_ALL, board.stickers, board.embed);
  const paste = (text: string): void => {
    const host = state.host.get();
    if (host === null) throw new Error("no host chosen");
    setLink(state, host.embed.url, EMBED_URL_PARSERS[host.kind].tryParse(text));
  };
  const video = () => {
    const host = state.host.get();
    if (host?.kind !== "Youtube" && host?.kind !== "Vimeo") throw new Error("no video");
    return host.embed;
  };
  return { ...board, state, paste, video };
}

it("offers videos to a Video, and more to an Embed", () => {
  expect(EMBED_SELECT_VIDEO_ONLY).toEqual(["Youtube", "Vimeo"]);
  expect(EMBED_SELECT_ALL).toEqual(Object.keys(LINKS));
});

it.each(EMBED_SELECT_ALL)("%s: the first good link adds the embed, the next one changes it", (type) => {
  const [first, second, saved] = LINKS[type];
  const { state, saves, stickers, embed, paste } = pick();
  toggleHost(state, type);
  paste("not a link");
  expect([saves, embed.get()]).toEqual([[], null]);
  paste(first);
  expect([saves, stickers.selectedIndex.get()]).toEqual([[[saved(first)]], 0]);
  const added = embed.get();
  paste(second);
  expect(saves.slice(1)).toEqual([[saved(second)]]);
  expect(embed.get()).toBe(added);
});

it.each<[EmbedHostType, boolean]>([
  ["GoogleDoc", true],
  ["GoogleForm", true],
  ["GoogleSlide", true],
  ["GoogleSheet", false],
  ["Youtube", false],
  ["Quizlet", false],
])("%s: a new link replaces the whole host: %s", (type, isReplaced) => {
  const [first, second, saved] = LINKS[type];
  const { embed, paste } = pick(saved(first));
  const before = embed.get()?.host.get();
  paste(second);
  const after = embed.get()?.host.get();
  expect(after === before).toBe(!isReplaced);
  expect(after && embedHostToRaw(after)).toEqual(saved(second));
});

it("a wrong link keeps the last good one, saves again and stops the playing", () => {
  const { state, stickers, embed, saves, paste } = pick(youtube());
  embed.get()?.playingStarted.set(true);
  embed.get()?.isPlaying.set(true);
  paste("nothing");
  expect(saves).toEqual([[youtube()]]);
  expect([embed.get()?.playingStarted.get(), embed.get()?.isPlaying.get()]).toEqual([false, false]);
  expect(state.host.get()?.embed.url.get()).toBeNull();
  // Opened again, the picker has the good link.
  expect(createEmbedSelect(EMBED_SELECT_ALL, stickers, embed).host.get()?.embed.url.get()).toBe(VIDEO_ID);
});

it("a saved Edpuzzle, Puzzel or Sutori embed changes in place", () => {
  const card = "1460006433054523395";
  for (const [host, link] of [[{ Edpuzzle: { url: "x" } }, card], [{ Puzzel: { url: "x" } }, card], [{ Sutori: { url: "x" } }, DOC]] satisfies [EmbedHost, string][]) {
    const { embed, paste } = pick(host);
    const before = embed.get()?.host.get();
    paste(link);
    expect(embed.get()?.host.get()).toBe(before);
    expect(before?.embed.url.get()).toBe(link);
  }
});

it("a click on the chosen host takes the choice back and deletes the embed", () => {
  const { state, saves } = pick(youtube());
  toggleHost(state, "Youtube");
  expect([state.host.get(), saves]).toEqual([null, [[]]]);
  toggleHost(state, "Vimeo");
  toggleHost(state, "Youtube");
  expect(state.host.get()?.kind).toBe("Youtube");
});

it("deletes the first embed of the list, not the one the picker edits; without one it only goes back", () => {
  const { state, saves } = pick(youtube({ url: "7BvLp4VdW1A" }), youtube());
  expect(state.host.get()?.embed.url.get()).toBe(VIDEO_ID);
  deleteEmbed(state);
  expect([state.host.get(), saves]).toEqual([null, [[youtube()]]]);
  const empty = pick();
  toggleHost(empty.state, "Quizlet");
  deleteEmbed(empty.state);
  expect([empty.state.host.get(), empty.saves]).toEqual([null, []]);
});

it("turning the clip off clears its times and saves; turning it on only shows the fields", () => {
  const { state, saves, video } = pick(youtube({ start_at: 3, end_at: 9 }));
  expect(video().clip.get()).toBe(true);
  setClip(state, video(), false);
  expect([video().clip.get(), saves]).toEqual([false, [[youtube()]]]);
  setClip(state, video(), true);
  expect([video().clip.get(), saves.length]).toEqual([true, 1]);
  setTime(state, video().startAt, 65);
  setTime(state, video().endAt, 70);
  setTime(state, video().endAt, null);
  expect(saves.slice(1)).toEqual([[youtube({ start_at: 65 })], [youtube({ start_at: 65, end_at: 70 })], [youtube({ start_at: 65 })]]);
});

it("saves a changed time also while the link is wrong", () => {
  const { state, saves, video, paste } = pick(youtube({ start_at: 3 }));
  paste("nothing");
  setTime(state, video().startAt, 4);
  expect(saves.at(-1)).toEqual([youtube({ start_at: 4 })]);
});

it("a time below zero becomes a large one; a fraction of a second throws and saves nothing", () => {
  const { state, saves } = pick(youtube());
  const time = createMutable<number | null>(null);
  setTime(state, time, -60);
  expect([time.get(), saves.length]).toEqual([4294967236, 1]);
  expect(() => setTime(state, time, 90.6)).toThrow("unwrap_throw");
  expect([time.get(), saves.length]).toEqual([4294967236, 1]);
});
