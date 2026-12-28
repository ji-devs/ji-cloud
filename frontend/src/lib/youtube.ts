// The video id in a YouTube link that a teacher pasted (get_id_from_url in components/src/stickers/embed/types/youtube.rs).
//
// Owns: findYoutubeId, isYoutubeId, youtubeId and videoIdFromQuery. The saved value is the pasted text, never the id. Consumers:
// ui/unit-thumbnail, ui/unit-value-view, the YouTube and Vimeo stickers of the boards (module/systems/stickers/embed/types).
// Cases: youtube.test.ts (the Rust file's own test list), types.test.ts of the stickers.
import { expectJi } from "./crash";

const ANY_YOUTUBE_DOMAIN = "youtube.com";
const REGULAR_URL_BASE = "https://www.youtube.com/watch?v=";
const SHARE_URL_BASE = "https://youtu.be/";
const EMBED_IFRAME_BASE = "<iframe ";
const EMBED_URL_BASE = "https://www.youtube.com/embed/";
const ID_LENGTH = 11;
/** Shorts and live streams, whose address names the video in its path. */
const PATH_URL = /^https?:\/\/(?:www\.|m\.)?youtube\.com\/(?:shorts|live)\/([\w-]{11})(?![\w-])/;

// Rust's \w, and a "|": links were saved with such ids. A new one must pass isYoutubeId.
const ID = new RegExp(String.raw`^[\p{Alphabetic}\p{M}\p{Nd}\p{Pc}\p{Join_Control}|\-]{${ID_LENGTH}}$`, "u");

function idAfter(text: string, base: string): string | undefined {
  const at = text.indexOf(base);
  if (at === -1) return undefined;
  const id = text.slice(at + base.length, at + base.length + ID_LENGTH);
  // The Rust cuts bytes, so a cut with another letter in it is no id.
  return /^[\x00-\x7f]*$/.test(id) && ID.test(id) ? id : undefined;
}

/** The value of `v=` in a link whose query has a `v`, up to the next "&"; its first "v=" need not be that one. */
export function videoIdFromQuery(text: string): string | undefined {
  const http = text.indexOf("http");
  const link = http === -1 ? text : text.slice(http);
  if (!URL.canParse(link) || !new URL(link).searchParams.has("v")) return undefined;
  const rest = link.slice(Math.max(link.indexOf("v="), 0) + 2);
  const end = rest.indexOf("&");
  return end === -1 ? rest : rest.slice(0, end);
}

/** get_id_from_url. */
export function findYoutubeId(url: string): string | undefined {
  if (ID.test(url)) return url;
  if (url.startsWith(REGULAR_URL_BASE)) return idAfter(url, REGULAR_URL_BASE);
  if (url.startsWith(SHARE_URL_BASE) && new TextEncoder().encode(url).length >= SHARE_URL_BASE.length + ID_LENGTH) return idAfter(url, SHARE_URL_BASE);
  if (url.startsWith(EMBED_IFRAME_BASE) || url.startsWith(EMBED_URL_BASE)) return idAfter(url, EMBED_URL_BASE);
  const inPath = PATH_URL.exec(url)?.[1];
  if (inPath !== undefined) return inPath;
  // Not checked, so it may have any length: such links were saved.
  return url.includes(ANY_YOUTUBE_DOMAIN) ? videoIdFromQuery(url) : undefined;
}

/** Whether YouTube could have made this id. */
export const isYoutubeId = (id: string): boolean => /^[\w-]{11}$/.test(id);

/** YoutubeUrl::get_id: a saved text without an id crashes. */
export function youtubeId(url: string): string {
  return expectJi(findYoutubeId(url), "Not a valid YouTube url");
}
