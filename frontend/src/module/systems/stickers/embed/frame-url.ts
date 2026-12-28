// The page that each host shows for an id (the get_*_url functions of components/src/stickers/embed/dom.rs:573-615).
// Consumers: ./embed.tsx, ./embed-raw.tsx. Cases: embed.test.tsx.
import type { EmbedHost } from "../../../../contract/index";
import { EMBED_URL_PARSERS, type EmbedHostKind } from "./types/types";

const FRAME_URLS: Readonly<Record<Exclude<EmbedHostKind, "Youtube">, (id: string) => string>> = {
  Vimeo: (id) => `https://player.vimeo.com/video/${id}`,
  GoogleDoc: (id) => `https://docs.google.com/document/d/e/${id}/pub?embedded=true`,
  GoogleForm: (id) => `https://docs.google.com/forms/d/e/${id}/viewform?embedded=true`,
  GoogleSheet: (id) => `https://docs.google.com/spreadsheets/d/e/${id}/pubhtml?widget=true&headers=false`,
  GoogleSlide: (id) => `https://docs.google.com/presentation/d/e/${id}/embed`,
  Edpuzzle: (id) => `https://edpuzzle.com/embed/media/${id}`,
  Puzzel: (id) => `https://puzzel.org/en/crossword/embed?p=${id}`,
  Quizlet: (id) => `https://quizlet.com/${id}/flashcards/embed`,
  Thinglink: (id) => `https://www.thinglink.com/card/${id}`,
  Sutori: (id) => `https://www.sutori.com/en/story/${id}/embed`,
};

/** The hosts that a sticker can show in an iframe; YouTube has its own player. */
export type FrameHostKind = keyof typeof FRAME_URLS;

/** Undefined for a saved link without an id: its frame stays empty, and the rest of the activity works. */
export function frameUrl(kind: FrameHostKind, url: string): string | undefined {
  const id = EMBED_URL_PARSERS[kind].findId(url);
  return id === undefined ? undefined : FRAME_URLS[kind](id);
}

/** data-host. */
export const HOST_NAMES: Readonly<Record<EmbedHostKind, string>> = {
  Youtube: "youtube",
  Vimeo: "vimeo",
  GoogleDoc: "google-doc",
  GoogleForm: "google-form",
  GoogleSheet: "google-sheet",
  GoogleSlide: "google-slide",
  Edpuzzle: "edpuzzle",
  Puzzel: "puzzel",
  Quizlet: "quizlet",
  Thinglink: "thinglink",
  Sutori: "sutori",
};

/** The kind and link of a saved host that is not YouTube. */
export function savedPage(host: Exclude<EmbedHost, { Youtube: unknown }>): { kind: FrameHostKind; url: string } {
  if ("Vimeo" in host) return { kind: "Vimeo", url: host.Vimeo.url };
  if ("GoogleDoc" in host) return { kind: "GoogleDoc", url: host.GoogleDoc.url };
  if ("GoogleForm" in host) return { kind: "GoogleForm", url: host.GoogleForm.url };
  if ("GoogleSheet" in host) return { kind: "GoogleSheet", url: host.GoogleSheet.url };
  if ("GoogleSlide" in host) return { kind: "GoogleSlide", url: host.GoogleSlide.url };
  if ("Edpuzzle" in host) return { kind: "Edpuzzle", url: host.Edpuzzle.url };
  if ("Puzzel" in host) return { kind: "Puzzel", url: host.Puzzel.url };
  if ("Quizlet" in host) return { kind: "Quizlet", url: host.Quizlet.url };
  if ("Thinglink" in host) return { kind: "Thinglink", url: host.Thinglink.url };
  return { kind: "Sutori", url: host.Sutori.url };
}
