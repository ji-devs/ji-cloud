// The embed picker of the Video and the Embed editor: which hosts it offers, and the embed being filled in.
//
// Owns: components/src/module/_groups/design/edit/embed/select/state.rs. The edits are actions.ts, the view select.tsx.
// Consumers: step 2 of module/kinds/{video,embed}. Cases: select.test.tsx.
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import type { EmbedSticker } from "../../../../../systems/stickers/embed/state";
import { newPartialUrlEmbed, newPartialVideoEmbed, partialEmbedHost, type EmbedHostKind, type PartialEmbedHost } from "../../../../../systems/stickers/embed/types/types";
import type { Sticker, Stickers } from "../../../../../systems/stickers/state";

/** EmbedHostType: the hosts that have a place in the picker. */
export type EmbedHostType = Exclude<EmbedHostKind, "Edpuzzle" | "Puzzel">;

/** EmbedSelectList::all, in the order of the picker. */
export const EMBED_SELECT_ALL: readonly EmbedHostType[] = ["Youtube", "Vimeo", "GoogleDoc", "GoogleForm", "GoogleSheet", "GoogleSlide", "Quizlet", "Thinglink", "Sutori"];
/** EmbedSelectList::video_only. */
export const EMBED_SELECT_VIDEO_ONLY: readonly EmbedHostType[] = ["Youtube", "Vimeo"];

export const HOST_DISPLAY_NAMES: Readonly<Record<EmbedHostType, string>> = {
  Youtube: "YouTube",
  Vimeo: "Vimeo",
  GoogleDoc: "Google Doc",
  GoogleForm: "Google Form",
  GoogleSheet: "Google Sheet",
  GoogleSlide: "Google Slide",
  Quizlet: "Quizlet",
  Thinglink: "Thinglink",
  Sutori: "Sutori",
};

/** EmbedHostType::as_str: the names of the pictures. */
export const HOST_IMAGE_NAMES: Readonly<Record<EmbedHostType, string>> = {
  Youtube: "youtube",
  Vimeo: "vimeo",
  GoogleDoc: "google-docs",
  GoogleForm: "google-forms",
  GoogleSheet: "google-sheets",
  GoogleSlide: "google-slides",
  Quizlet: "quizlet",
  Thinglink: "thinglink",
  Sutori: "sutori",
};

export interface EmbedSelectState<T = Sticker> {
  readonly stickers: Stickers<T>;
  /** The embed on the board: the kind's base keeps it up to date from the sticker list. */
  readonly embed: Mutable<EmbedSticker | null>;
  /** The host that was chosen, whose link may still be missing; null shows the list of hosts. */
  readonly host: Mutable<PartialEmbedHost | null>;
  readonly typeList: readonly EmbedHostType[];
}

/** EmbedSelect::new: starts from the embed that is on the board now. */
export function createEmbedSelect<T>(typeList: readonly EmbedHostType[], stickers: Stickers<T>, embed: Mutable<EmbedSticker | null>): EmbedSelectState<T> {
  return { stickers, embed, host: createMutable(hostToEdit(embed.get())), typeList };
}

/**
 * The host of an embed, to fill in: a video's options are the board's own Mutables, the link is a copy. Null, which shows
 * the list, without an embed and for a saved one that has no place in the picker.
 */
export function hostToEdit(embed: EmbedSticker | null): PartialEmbedHost | null {
  const host = embed?.host.get();
  return host === undefined || hostType(host) === undefined ? null : partialEmbedHost(host);
}

/** partial_to_type: undefined for a saved Edpuzzle or Puzzel embed. */
export function hostType({ kind }: Pick<PartialEmbedHost, "kind">): EmbedHostType | undefined {
  return kind === "Edpuzzle" || kind === "Puzzel" ? undefined : kind;
}

/** type_to_partial: a host without a link. */
export function newPartialHost(type: EmbedHostType): PartialEmbedHost {
  return type === "Youtube" || type === "Vimeo" ? { kind: type, embed: newPartialVideoEmbed() } : { kind: type, embed: newPartialUrlEmbed() };
}
