import { expect, it } from "vitest";
import type { EmbedHost } from "../../../../../../contract/index";
import { EMBED_URL_PARSERS, embedHostToRaw } from "../../../../../systems/stickers/embed/types/types";
import { createEmbedBoard, VIDEO_ID, youtube } from "../testing";
import { chooseHost, deleteEmbed, followEmbed, goBack, setClip, setLink, setTime } from "./actions";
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
  Sutori: ["https://www.sutori.com/en/story/water--Fio6iy8J3qStAa3s6pRjWV7R", "https://www.sutori.com/en/story/land--Fio6iy8J3qStAa3s6pRjWV7R", (url) => ({ Sutori: { url } })],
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
  chooseHost(state, type);
  paste("not a link");
  expect([saves, embed.get()]).toEqual([[], null]);
  paste(first);
  expect([saves, stickers.selectedIndex.get()]).toEqual([[[saved(first)]], 0]);
  const added = embed.get();
  paste(second);
  expect(saves.slice(1)).toEqual([[saved(second)]]);
  expect(embed.get()).toBe(added);
});

it.each(EMBED_SELECT_ALL)("%s: a new link changes the host in place", (type) => {
  const [first, second, saved] = LINKS[type];
  const { embed, paste } = pick(saved(first));
  const before = embed.get()?.host.get();
  paste(second);
  const after = embed.get()?.host.get();
  expect(after).toBe(before);
  expect(after && embedHostToRaw(after)).toEqual(saved(second));
});

it("a wrong link changes and saves nothing", () => {
  const { state, stickers, embed, saves, paste } = pick(youtube());
  embed.get()?.isPlaying.set(true);
  paste("nothing");
  expect([saves, embed.get()?.isPlaying.get()]).toEqual([[], true]);
  expect(state.host.get()?.embed.url.get()).toBeNull();
  // Opened again, the picker has the good link.
  expect(createEmbedSelect(EMBED_SELECT_ALL, stickers, embed).host.get()?.embed.url.get()).toBe(VIDEO_ID);
});

it("a saved Edpuzzle or Puzzel embed shows the list, and another host replaces it", () => {
  for (const host of [{ Edpuzzle: { url: "x" } }, { Puzzel: { url: "x" } }] satisfies EmbedHost[]) {
    const { state, saves, paste } = pick(host);
    expect(state.host.get()).toBeNull();
    chooseHost(state, "Youtube");
    paste(VIDEO_ID);
    expect(saves).toEqual([[youtube()]]);
  }
});

it("going back keeps the embed; its own host opens with its link, another one without", () => {
  const { state, saves, paste } = pick(youtube({ start_at: 3 }));
  goBack(state);
  expect([state.host.get(), saves]).toEqual([null, []]);
  chooseHost(state, "Youtube");
  expect(state.host.get()?.embed.url.get()).toBe(VIDEO_ID);
  goBack(state);
  chooseHost(state, "Vimeo");
  expect([state.host.get()?.embed.url.get(), saves]).toEqual([null, []]);
  paste("317852618");
  expect(saves).toEqual([[LINKS.Vimeo[2]("317852618")]]);
});

it("follows the board: the list without an embed, the other embed after a delete, and its own embed as it is filled in", () => {
  const { state, embed } = pick(youtube());
  const [chosen, own] = [state.host.get(), embed.get()];
  followEmbed(state, own, null);
  expect(state.host.get()).toBe(chosen);
  followEmbed(state, own, own);
  expect(state.host.get()).toBe(chosen);
  followEmbed(state, null, own);
  expect(state.host.get()).toBeNull();
  followEmbed(state, own, pick(youtube()).embed.get());
  expect(state.host.get()?.embed.url.get()).toBe(VIDEO_ID);
});

it("deletes the embed the picker edits; without one it only goes back", () => {
  const { state, saves } = pick(youtube({ url: "7BvLp4VdW1A" }), youtube());
  expect(state.host.get()?.embed.url.get()).toBe(VIDEO_ID);
  deleteEmbed(state);
  expect([state.host.get(), saves]).toEqual([null, [[youtube({ url: "7BvLp4VdW1A" })]]]);
  const empty = pick();
  chooseHost(empty.state, "Quizlet");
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

it("saves whole seconds from zero on", () => {
  const { state, saves, video } = pick(youtube());
  setTime(state, video().startAt, -60);
  setTime(state, video().startAt, 20.7);
  expect(saves).toEqual([[youtube({ start_at: 0 })], [youtube({ start_at: 21 })]]);
});
