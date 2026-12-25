// What a saved embed is shown as, and which stickers cannot be shown at all.
//
// Owns: the panics of render_sticker_embed_raw (components/src/stickers/embed/dom.rs:404-697), apart from its view: they
// belong to the computation that builds the sticker, so callers read these functions in a routedMemo.
// Consumers: ./embed-raw.tsx, ../stickers-raw.tsx, players that draw their stickers one by one. Cases: embed.test.tsx.
import type { EmbedHost, GroupsDesignSticker, YoutubeEmbed } from "../../../../contract/index";
import { withCurrentTags } from "../legacy-tags";
import { frameKind, frameUrl, savedPage, type FrameHostKind } from "./frame-url";
import { YOUTUBE_URL } from "./types/youtube";

export type ShownHost =
  | { readonly youtube: YoutubeEmbed; readonly videoId: string }
  | { readonly kind: FrameHostKind; readonly src: string };

/** Crashes for a host without a renderer and for a link without an id. */
export function shownHost(host: EmbedHost): ShownHost {
  if ("Youtube" in host) return { youtube: host.Youtube, videoId: YOUTUBE_URL.getId(host.Youtube.url) };
  const { kind, url } = savedPage(host);
  const shown = frameKind(kind);
  return { kind: shown, src: frameUrl(shown, url) };
}

/** Crashes at the first sticker that cannot be shown: none of the stickers drawn together with it appears. */
export function checkStickersShown(stickers: readonly GroupsDesignSticker[]): void {
  for (const saved of stickers) {
    const sticker = withCurrentTags(saved);
    if ("Embed" in sticker) shownHost(sticker.Embed.host);
  }
}
