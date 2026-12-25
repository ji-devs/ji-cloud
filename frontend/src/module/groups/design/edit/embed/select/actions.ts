// What the embed picker changes: it adds, updates and deletes the embed on the board as the link and the options change.
//
// Owns: components/src/module/_groups/design/edit/embed/select/actions.rs and the changes of select/dom.rs.
// Consumers: select.tsx, embeds/. Cases: actions.test.ts.
import type { Result } from "../../../../../../contract/index";
import type { Mutable } from "../../../../../../lib/mutable";
import { addEmbed, deleteIndex } from "../../../../../systems/stickers/actions";
import type { EmbedSticker } from "../../../../../systems/stickers/embed/state";
import { embedHostToRaw, fullEmbedHost, updateUrlFromPartial, updateVideoFromPartial, type EmbedHostState, type PartialEmbedHost, type VideoHostKind } from "../../../../../systems/stickers/embed/types/types";
import type { PartialVideoEmbed } from "../../../../../systems/stickers/embed/types/video";
import { callChange } from "../../../../../systems/stickers/state";
import { hostToEdit, newPartialHost, type EmbedHostType, type EmbedSelectState } from "./state";

/** A click on a host in the list: the embed's own host opens with its link, another one without. */
export function chooseHost<T>(state: EmbedSelectState<T>, type: EmbedHostType): void {
  const saved = hostToEdit(state.embed.get());
  state.host.set(saved?.kind === type ? saved : newPartialHost(type));
}

/** Back to the list of hosts. The embed stays on the board until another host has a good link. */
export function goBack<T>(state: EmbedSelectState<T>): void {
  state.host.set(null);
}

/** The board has another embed, or none any more. One that the picker added itself is filled in already. */
export function followEmbed<T>(state: EmbedSelectState<T>, embed: EmbedSticker | null, previous: EmbedSticker | null): void {
  if (previous !== null && embed !== previous) state.host.set(hostToEdit(embed));
}

/** The link or an option changed. The first good link puts the embed on the board; without a good one nothing changes. */
export function onEmbedValueChange<T>(state: EmbedSelectState<T>): void {
  const partial = state.host.get();
  const embed = state.embed.get();
  if (partial === null) return;
  const full = fullEmbedHost(partial);
  if (!full.ok) return;
  if (embed === null) addEmbed(state.stickers, embedHostToRaw(full.value));
  else updateEmbedSticker(state, embed, partial, full.value);
}

export function deleteEmbed<T>(state: EmbedSelectState<T>): void {
  const { stickers } = state;
  const embed = state.embed.get();
  const at = stickers.list.get().findIndex((item) => {
    const sticker = stickers.as.sticker(item);
    return sticker.kind === "Embed" && sticker.embed === embed;
  });
  if (at !== -1) deleteIndex(stickers, at);
  state.host.set(null);
}

/** The same kind of host changes in place; another one replaces it. */
function updateEmbedSticker<T>({ stickers }: EmbedSelectState<T>, embed: EmbedSticker, partial: PartialEmbedHost, full: EmbedHostState): void {
  const current = embed.host.get();
  if (isVideo(current) && isVideo(partial) && current.kind === partial.kind) updateVideoFromPartial(current.embed, partial.embed);
  else if (!isVideo(current) && !isVideo(partial) && current.kind === partial.kind) updateUrlFromPartial(current.embed, partial.embed);
  else embed.host.set(full);
  embed.playingStarted.setNeq(false);
  embed.isPlaying.setNeq(false);
  callChange(stickers);
}

const isVideo = <H extends { readonly kind: string }>(host: H): host is Extract<H, { readonly kind: VideoHostKind }> => host.kind === "Youtube" || host.kind === "Vimeo";

/** A text in the link field: the link when it can be read, otherwise none. */
export function setLink<T>(state: EmbedSelectState<T>, url: Mutable<string | null>, link: Result<string, string>): void {
  url.set(link.ok ? link.value : null);
  onEmbedValueChange(state);
}

/** The "Clip video" checkbox. Off clears the times and saves; on only shows their fields. */
export function setClip<T>(state: EmbedSelectState<T>, { clip, startAt, endAt }: PartialVideoEmbed, isOn: boolean): void {
  clip.set(isOn);
  if (isOn) return;
  startAt.set(null);
  endAt.set(null);
  onEmbedValueChange(state);
}

/** The API takes no more than 32 bits. */
const MAX_SECONDS = 2 ** 32 - 1;

/** Saved in whole seconds. */
export function setTime<T>(state: EmbedSelectState<T>, time: Mutable<number | null>, value: number | null): void {
  time.set(value === null ? null : Math.min(Math.max(Math.round(value), 0), MAX_SECONDS));
  onEmbedValueChange(state);
}
