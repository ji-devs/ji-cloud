// What a saved embed is shown as. Consumer: ./embed-raw.tsx. Cases: embed.test.tsx.
import type { EmbedHost, YoutubeEmbed } from "../../../../contract/index";
import { frameUrl, savedPage, type FrameHostKind } from "./frame-url";
import { YOUTUBE_URL } from "./types/youtube";

export type ShownHost =
  | { readonly youtube: YoutubeEmbed; readonly videoId: string | undefined }
  | { readonly kind: FrameHostKind; readonly src: string | undefined };

/** A saved link without an id has no video or address: its place stays empty. */
export function shownHost(host: EmbedHost): ShownHost {
  if ("Youtube" in host) return { youtube: host.Youtube, videoId: YOUTUBE_URL.findId(host.Youtube.url) };
  const { kind, url } = savedPage(host);
  return { kind, src: frameUrl(kind, url) };
}
