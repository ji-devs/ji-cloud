// Every kind of page a teacher can embed, while it is edited.
//
// Owns: components/src/stickers/embed/types/mod.rs: EmbedHost (complete), PartialEmbedHost (its link may be missing),
// the change between them and to and from the saved form. The link parsers are the host files; get them with urlOf.
// Consumers: ../state.ts, ../embed.tsx, ../embed-raw.tsx, the design group's embed step. Cases: types.test.ts.
import type { Embed, EmbedHost, Result } from "../../../../../contract/index";
import { identityTransform } from "../../../../../lib/module-body/body";
import { EDPUZZLE_URL } from "./edpuzzle";
import { GOOGLE_DOC_URL } from "./google-doc";
import { GOOGLE_FORM_URL } from "./google-form";
import { GOOGLE_SHEET_URL } from "./google-sheet";
import { GOOGLE_SLIDE_URL } from "./google-slide";
import { PUZZEL_URL } from "./puzzel";
import { QUIZLET_URL } from "./quizlet";
import { SUTORI_URL } from "./sutori";
import { THINGLINK_URL } from "./thinglink";
import { fullUrlEmbed, partialUrlEmbed, updateUrlFromPartial, urlEmbedFromRaw, urlEmbedToRaw, type PartialUrlEmbed, type UrlEmbed, type UrlParser } from "./url";
import { fullVideoEmbed, partialVideoEmbed, updateVideoFromPartial, videoEmbedFromRaw, videoEmbedToRaw, type PartialVideoEmbed, type VideoEmbed } from "./video";
import { VIMEO_URL } from "./vimeo";
import { YOUTUBE_URL } from "./youtube";

export { newPartialUrlEmbed } from "./url";
export { newPartialVideoEmbed } from "./video";

export type VideoHostKind = "Youtube" | "Vimeo";
export type UrlHostKind = "GoogleDoc" | "GoogleForm" | "GoogleSheet" | "GoogleSlide" | "Edpuzzle" | "Puzzel" | "Quizlet" | "Thinglink" | "Sutori";
export type EmbedHostKind = VideoHostKind | UrlHostKind;

/** EmbedHost. */
export type EmbedHostState = { readonly kind: VideoHostKind; readonly embed: VideoEmbed } | { readonly kind: UrlHostKind; readonly embed: UrlEmbed };
/** PartialEmbedHost. */
export type PartialEmbedHost = { readonly kind: VideoHostKind; readonly embed: PartialVideoEmbed } | { readonly kind: UrlHostKind; readonly embed: PartialUrlEmbed };

/** Each host's ParseUrlExt. */
export const EMBED_URL_PARSERS: Readonly<Record<EmbedHostKind, UrlParser>> = {
  Youtube: YOUTUBE_URL,
  Vimeo: VIMEO_URL,
  GoogleDoc: GOOGLE_DOC_URL,
  GoogleForm: GOOGLE_FORM_URL,
  GoogleSheet: GOOGLE_SHEET_URL,
  GoogleSlide: GOOGLE_SLIDE_URL,
  Edpuzzle: EDPUZZLE_URL,
  Puzzel: PUZZEL_URL,
  Quizlet: QUIZLET_URL,
  Thinglink: THINGLINK_URL,
  Sutori: SUTORI_URL,
};

/** PartialEmbedHost::full: an error without a link. */
export function fullEmbedHost(partial: PartialEmbedHost): Result<EmbedHostState, string> {
  if (partial.kind === "Youtube" || partial.kind === "Vimeo") {
    const full = fullVideoEmbed(partial.embed);
    return full.ok ? { ok: true, value: { kind: partial.kind, embed: full.value } } : full;
  }
  const full = fullUrlEmbed(partial.embed);
  return full.ok ? { ok: true, value: { kind: partial.kind, embed: full.value } } : full;
}

/** EmbedHost::partial. */
export function partialEmbedHost(host: EmbedHostState): PartialEmbedHost {
  if (host.kind === "Youtube" || host.kind === "Vimeo") return { kind: host.kind, embed: partialVideoEmbed(host.embed) };
  return { kind: host.kind, embed: partialUrlEmbed(host.embed) };
}

/** From<RawEmbedHost> for EmbedHost. */
export function embedHostFromRaw(raw: EmbedHost): EmbedHostState {
  if ("Youtube" in raw) return { kind: "Youtube", embed: videoEmbedFromRaw(raw.Youtube) };
  if ("Vimeo" in raw) return { kind: "Vimeo", embed: videoEmbedFromRaw(raw.Vimeo) };
  if ("GoogleDoc" in raw) return { kind: "GoogleDoc", embed: urlEmbedFromRaw(raw.GoogleDoc) };
  if ("GoogleForm" in raw) return { kind: "GoogleForm", embed: urlEmbedFromRaw(raw.GoogleForm) };
  if ("GoogleSheet" in raw) return { kind: "GoogleSheet", embed: urlEmbedFromRaw(raw.GoogleSheet) };
  if ("GoogleSlide" in raw) return { kind: "GoogleSlide", embed: urlEmbedFromRaw(raw.GoogleSlide) };
  if ("Edpuzzle" in raw) return { kind: "Edpuzzle", embed: urlEmbedFromRaw(raw.Edpuzzle) };
  if ("Puzzel" in raw) return { kind: "Puzzel", embed: urlEmbedFromRaw(raw.Puzzel) };
  if ("Quizlet" in raw) return { kind: "Quizlet", embed: urlEmbedFromRaw(raw.Quizlet) };
  if ("Thinglink" in raw) return { kind: "Thinglink", embed: urlEmbedFromRaw(raw.Thinglink) };
  return { kind: "Sutori", embed: urlEmbedFromRaw(raw.Sutori) };
}

/** From<&EmbedHost> for RawEmbedHost. */
export function embedHostToRaw(host: EmbedHostState): EmbedHost {
  switch (host.kind) {
    case "Youtube":
      return { Youtube: videoEmbedToRaw(host.embed) };
    case "Vimeo":
      return { Vimeo: videoEmbedToRaw(host.embed) };
    case "GoogleDoc":
      return { GoogleDoc: urlEmbedToRaw(host.embed) };
    case "GoogleForm":
      return { GoogleForm: urlEmbedToRaw(host.embed) };
    case "GoogleSheet":
      return { GoogleSheet: urlEmbedToRaw(host.embed) };
    case "GoogleSlide":
      return { GoogleSlide: urlEmbedToRaw(host.embed) };
    case "Edpuzzle":
      return { Edpuzzle: urlEmbedToRaw(host.embed) };
    case "Puzzel":
      return { Puzzel: urlEmbedToRaw(host.embed) };
    case "Quizlet":
      return { Quizlet: urlEmbedToRaw(host.embed) };
    case "Thinglink":
      return { Thinglink: urlEmbedToRaw(host.embed) };
    case "Sutori":
      return { Sutori: urlEmbedToRaw(host.embed) };
  }
}

export { updateUrlFromPartial, updateVideoFromPartial };

/** EmbedExt::new: in the middle, at the native size. */
export function newEmbed(host: EmbedHost): Embed {
  return { host, transform: identityTransform() };
}
