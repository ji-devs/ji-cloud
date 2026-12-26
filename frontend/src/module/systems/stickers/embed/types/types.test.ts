import { describe, expect, it } from "vitest";
import type { EmbedHost } from "../../../../../contract/index";
import { EMBED_URL_PARSERS, embedHostFromRaw, embedHostToRaw, fullEmbedHost, newPartialUrlEmbed, newPartialVideoEmbed, partialEmbedHost, updateUrlFromPartial, updateVideoFromPartial, type EmbedHostKind } from "./types";

const DOC = "2PACX-1vRrrIu56i3JhBHBGDsiWfBNwJT5mMpy4Cv45rxa_jt9qMJvMFSldyeEboMXYaniqNfAdU93rUhVKXQL";
const FORM = "1FAIpQLSeTmw5QSosWr6GoE93EPIXsAdzTnnMzRpQMT9XBawEUJVD_SA";
const SHEET = "2PACX-1vQJ_SKKAS4a6sZ8Qyb7SQk1EzXinWx00EBmDciSVTgNoOiYtRCKa3Gifgvfp715PgawB6q_tTc3E5u-";
const SLIDE = "2PACX-1vRZjr3og_4bSCwmudg9n3Ulpz1KwobzA8y47tChdrZ2RXT1vwuw4eZjJj2e30esmQErbbTerJ4GF4Xc";
const CARD = "1460006433054523395";

// The Rust tests' own lists, with the id each one gives, and the same shapes for the hosts whose test was commented out.
const VALID: readonly [EmbedHostKind, string, string][] = [
  ["Youtube", "https://www.youtube.com/watch?v=UQosz5VNsjY", "UQosz5VNsjY"],
  ["Youtube", "https://www.youtube.com/watch?v=UQosz5VNsjY&t=55s", "UQosz5VNsjY"],
  ["Youtube", "https://youtu.be/UQosz5VNsjY", "UQosz5VNsjY"],
  ["Youtube", "https://youtu.be/UQosz5VNsjY?t=58", "UQosz5VNsjY"],
  ["Youtube", '<iframe width="560" height="315" src="https://www.youtube.com/embed/UQosz5VNsjY?start=58" title="YouTube video player"></iframe>', "UQosz5VNsjY"],
  ["Youtube", "<iframe width='560' src='https://www.youtube.com/embed/UQosz5VNsjY?start=58'></iframe>", "UQosz5VNsjY"],
  ["Youtube", "https://www.youtube.com/embed/UQosz5VNsjY", "UQosz5VNsjY"],
  ["Youtube", "UQosz5VNsjY", "UQosz5VNsjY"],
  ["Youtube", "https://www.youtube.com/watch?app=desktop&feature=youtu.be&v=7BvLp4VdW1A", "7BvLp4VdW1A"],
  ["Youtube", "https://m.youtube.com/watch?v=0op1YgeiDl8", "0op1YgeiDl8"],
  ["Youtube", "חשבון פשוטhttps://www.youtube.com/watch?v=lgZtuGgAZvo", "lgZtuGgAZvo"],
  ["Vimeo", "https://vimeo.com/317852618", "317852618"],
  ["Vimeo", "https://vimeo.com/317852618#t=60s", "317852618"],
  ["Vimeo", '<iframe src="https://player.vimeo.com/video/317852618?h=7b3f53e9a8" width="640"></iframe>\n<p><a href="https://vimeo.com/1">x</a></p>', "317852618"],
  ["Vimeo", "https://player.vimeo.com/video/317852618?h=7b3f53e9a8", "317852618"],
  ["Vimeo", "317852618", "317852618"],
  ["GoogleDoc", `<iframe src="https://docs.google.com/document/d/e/${DOC}/pub?embedded=true"></iframe>`, DOC],
  ["GoogleDoc", `https://docs.google.com/document/d/e/${DOC}/pub`, DOC],
  ["GoogleDoc", DOC, DOC],
  ["GoogleForm", `<iframe src="https://docs.google.com/forms/d/e/${FORM}/viewform?embedded=true">Loading…</iframe>`, FORM],
  ["GoogleForm", `https://docs.google.com/forms/d/e/${FORM}/viewform?usp=sf_link`, FORM],
  ["GoogleForm", FORM, FORM],
  ["GoogleSheet", `https://docs.google.com/spreadsheets/d/e/${SHEET}/pubhtml?widget=true&amp;headers=false`, SHEET],
  ["GoogleSheet", SHEET, SHEET],
  ["GoogleSlide", `<iframe src="https://docs.google.com/presentation/d/e/${SLIDE}/embed?start=false" width="960"></iframe>`, SLIDE],
  ["GoogleSlide", SLIDE, SLIDE],
  ["Quizlet", '<iframe src="https://quizlet.com/603057919/flashcards/embed?i=3rxkfr&x=1jj1" width="1200"></iframe>', "603057919"],
  ["Quizlet", "https://quizlet.com/603057919/flashcards/embed?i=3rxkfr&x=1jj1", "603057919"],
  ["Thinglink", `https://www.thinglink.com/card/${CARD}`, CARD],
  ["Edpuzzle", `https://www.edpuzzle.com/card/${CARD}`, CARD],
  ["Puzzel", `https://www.puzzel.com/card/${CARD}`, CARD],
  ["Sutori", "https://www.sutori.com/en/story/timeline-of-israel-and-water--Fio6iy8J3qStAa3s6pRjWV7R/embed", "timeline-of-israel-and-water--Fio6iy8J3qStAa3s6pRjWV7R"],
];
/** Not taken any more, but saved before: still read. */
const SAVED: readonly [EmbedHostKind, string, string][] = [
  ["Youtube", "UQosz|VNsjY", "UQosz|VNsjY"],
  ["Youtube", "https://m.youtube.com/watch?v=0op1YgeiDl8-", "0op1YgeiDl8-"],
  ["Vimeo", "https://www.youtube.com/watch?v=UQosz5VNsjY&t=1", "UQosz5VNsjY"],
  ["Thinglink", "146000643305452339|", "146000643305452339|"],
];
const INVALID: readonly [EmbedHostKind, string][] = [
  ["Youtube", ""],
  ["Youtube", "UQosz5VNsj"],
  ["Youtube", "https://youtu.be/UQosz5"],
  ["Youtube", "https://www.youtube.com/watch?x=1"],
  ["Youtube", "https://www.youtube.com/watch?v"],
  ["Youtube", "https://www.youtube.com/watch?v=UQoszאבגVN"],
  ["Vimeo", "https://vimeo.com/channels"],
  ["GoogleDoc", `https://docs.google.com/document/d/${DOC}/edit`],
  ["GoogleDoc", SHEET.slice(1)],
  ["GoogleForm", '<iframe src="https://example.com/a-page-long-enough-to-hold-the-id-of-a-google-form-in-it-somewhere"></iframe>'],
  ["Quizlet", "https://quizlet.com/60305791/flashcards"],
  ["Edpuzzle", "https://edpuzzle.com/embed/media/60da549e8bb4e641682248c4"],
  ["Puzzel", "https://puzzel.org/en/crossword/embed?p=-Mcv2dXz8i0Xj9YWeLfN"],
  ["Sutori", `https://docs.google.com/spreadsheets/d/e/${SHEET}/pubhtml`],
];

describe("links", () => {
  it.each(VALID)("%s takes %s", (kind, text, id) => {
    expect(EMBED_URL_PARSERS[kind].tryParse(text)).toEqual({ ok: true, value: text });
    expect(EMBED_URL_PARSERS[kind].getId(text)).toBe(id);
  });
  it.each(INVALID)("%s refuses %s", (kind, text) => {
    expect(EMBED_URL_PARSERS[kind].tryParse(text).ok).toBe(false);
  });
  it.each(SAVED)("%s reads the saved %s, but takes no new one", (kind, text, id) => {
    expect(EMBED_URL_PARSERS[kind].tryParse(text).ok).toBe(false);
    expect(EMBED_URL_PARSERS[kind].findId(text)).toBe(id);
  });
  it("crashes on a saved link without an id, with the host's message", () => {
    expect(() => EMBED_URL_PARSERS.Youtube.getId("x")).toThrow();
  });
});

const video = { url: "a", start_at: 3, end_at: null, captions: true, muted: false, autoplay: true, done_action: "Next" } as const;

it("knows a clip by its start or end, and saves without it", () => {
  const host = embedHostFromRaw({ Vimeo: video });
  if (host.kind !== "Vimeo") throw new Error("not Vimeo");
  expect(host.embed.clip.get()).toBe(true);
  expect(embedHostToRaw(host)).toEqual({ Vimeo: video });
  const without = embedHostFromRaw({ Vimeo: { ...video, start_at: null } });
  expect(without.kind === "Vimeo" && without.embed.clip.get()).toBe(false);
});

it("is complete once it has a link, and shares its options with the partial form", () => {
  expect(fullEmbedHost({ kind: "Youtube", embed: newPartialVideoEmbed() }).ok).toBe(false);
  expect(fullEmbedHost({ kind: "Quizlet", embed: newPartialUrlEmbed() }).ok).toBe(false);
  const host = embedHostFromRaw({ Youtube: video });
  const partial = partialEmbedHost(host);
  if (host.kind !== "Youtube" || partial.kind !== "Youtube") throw new Error("not YouTube");
  partial.embed.muted.set(true);
  partial.embed.url.set("b");
  expect([host.embed.muted.get(), host.embed.url.get()]).toEqual([true, "a"]);
  const full = fullEmbedHost(partial);
  expect(full.ok && embedHostToRaw(full.value)).toEqual({ Youtube: { ...video, url: "b", muted: true } });
});

it("takes over nothing while the link is missing", () => {
  const host = embedHostFromRaw({ Youtube: video });
  if (host.kind !== "Youtube") throw new Error("not YouTube");
  const partial = newPartialVideoEmbed();
  expect(updateVideoFromPartial(host.embed, partial).ok).toBe(false);
  expect(embedHostToRaw(host)).toEqual({ Youtube: video });
  partial.url.set("b");
  expect(updateVideoFromPartial(host.embed, partial).ok).toBe(true);
  expect(embedHostToRaw(host)).toEqual({ Youtube: { url: "b", start_at: null, end_at: null, captions: false, muted: false, autoplay: false, done_action: null } });
  const page = embedHostFromRaw({ Sutori: { url: "a" } } satisfies EmbedHost);
  if (page.kind !== "Sutori") throw new Error("not Sutori");
  expect(updateUrlFromPartial(page.embed, newPartialUrlEmbed()).ok).toBe(false);
  expect(page.embed.url.get()).toBe("a");
});
