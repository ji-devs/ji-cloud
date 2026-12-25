// Vimeo links (components/src/stickers/embed/types/vimeo.rs).
//
// Consumers: embed.tsx, embed-raw.tsx, the design group's embed step. Cases: types.test.ts (the Rust file's own list).
import { videoIdFromQuery } from "../../../../../lib/youtube";
import { urlParser } from "./url";

/** The field of Vimeo once took YouTube links, so there are saved ones. */
const SAVED_YOUTUBE_DOMAIN = "youtube.com";
const REGULAR_URL_BASES = ["https://vimeo.com/", "https://www.vimeo.com/"] as const;
const EMBED_IFRAME_BASE = "<iframe ";
const EMBED_URL_BASE = "https://player.vimeo.com/video/";

const ID = /^[0-9]+$/;
const leadingDigits = (text: string): string | undefined => /^[0-9]+/.exec(text)?.[0];

function getIdFromUrl(url: string): string | undefined {
  if (ID.test(url)) return url;
  const regular = REGULAR_URL_BASES.find((base) => url.startsWith(base));
  if (regular !== undefined) return leadingDigits(url.slice(regular.length));
  if (url.startsWith(EMBED_IFRAME_BASE) || url.startsWith(EMBED_URL_BASE)) {
    const at = url.indexOf(EMBED_URL_BASE);
    return at === -1 ? undefined : leadingDigits(url.slice(at + EMBED_URL_BASE.length));
  }
  return url.includes(SAVED_YOUTUBE_DOMAIN) ? videoIdFromQuery(url) : undefined;
}

export const VIMEO_URL = urlParser(getIdFromUrl, (id) => ID.test(id), "Not a valid Vimeo url");
