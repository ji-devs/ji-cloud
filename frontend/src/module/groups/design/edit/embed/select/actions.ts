// What the embed picker changes: it adds, updates and deletes the embed on the board as the link and the options change.
//
// Owns: components/src/module/_groups/design/edit/embed/select/actions.rs and the changes of select/dom.rs.
// Consumers: select.tsx, embeds/. Cases: actions.test.ts.
import type { Result } from "../../../../../../contract/index";
import { panic } from "../../../../../../lib/crash";
import type { Mutable } from "../../../../../../lib/mutable";
import { logInfo } from "../../../../../shell/edit/log";
import { addEmbed, deleteIndex } from "../../../../../systems/stickers/actions";
import type { EmbedSticker } from "../../../../../systems/stickers/embed/state";
import { embedHostToRaw, fullEmbedHost, updateUrlFromPartial, updateVideoFromPartial, type EmbedHostState, type PartialEmbedHost, type VideoHostKind } from "../../../../../systems/stickers/embed/types/types";
import type { PartialVideoEmbed } from "../../../../../systems/stickers/embed/types/video";
import { callChange } from "../../../../../systems/stickers/state";
import { newPartialHost, type EmbedHostType, type EmbedSelectState } from "./state";

/**
 * partial_to_type.
 * Legacy behavior: a saved Edpuzzle, Puzzel or Sutori embed crashes the picker
 * (frontend/apps/crates/components/src/module/_groups/design/edit/embed/select/dom.rs:211-225, PB-Q-embed-15).
 */
export function hostType({ kind }: PartialEmbedHost): EmbedHostType {
  return kind === "Edpuzzle" || kind === "Puzzel" || kind === "Sutori" ? panic("not yet implemented") : kind;
}

/** A click on a host in the list; on the chosen one it takes the choice back. */
export function toggleHost<T>(state: EmbedSelectState<T>, type: EmbedHostType): void {
  const host = state.host.get();
  state.host.set(host !== null && hostType(host) === type ? null : newPartialHost(type));
  onEmbedValueChange(state);
}

/**
 * The link or an option changed. The first good link puts the embed on the board.
 * Legacy behavior: with an embed on the board also a wrong link saves, and the embed keeps its last good one
 * (frontend/apps/crates/components/src/module/_groups/design/edit/embed/select/actions.rs:28-30, 48-53, PB-Q-embed-04, PB-Q-embed-05).
 */
export function onEmbedValueChange<T>(state: EmbedSelectState<T>): void {
  const partial = state.host.get();
  const embed = state.embed.get();
  if (partial === null) {
    deleteEmbedSticker(state);
  } else if (embed === null) {
    const full = fullEmbedHost(partial);
    if (full.ok) addEmbed(state.stickers, embedHostToRaw(full.value));
  } else {
    updateEmbedSticker(state, embed, partial);
  }
}

/** Both the Back and the Delete button (PB-Q-embed-03). */
export function deleteEmbed<T>(state: EmbedSelectState<T>): void {
  deleteEmbedSticker(state);
  state.host.set(null);
}

function updateEmbedSticker<T>({ stickers }: EmbedSelectState<T>, embed: EmbedSticker, partial: PartialEmbedHost): void {
  updateFullFromPartial(embed.host, partial);
  embed.playingStarted.setNeq(false);
  embed.isPlaying.setNeq(false);
  callChange(stickers);
}

/** The first embed of the list, which need not be the one the picker edits (PB-Q-embed-07). */
function deleteEmbedSticker<T>({ stickers }: EmbedSelectState<T>): void {
  const at = stickers.list.get().findIndex((item) => stickers.as.sticker(item).kind === "Embed");
  if (at === -1) logInfo("No embed to delete");
  else deleteIndex(stickers, at);
}

/**
 * Legacy behavior: a Google Doc, Form or Slide is replaced, which draws it anew; every other host changes in place
 * (frontend/apps/crates/components/src/module/_groups/design/edit/embed/select/actions.rs:71-106, PB-Q-embed-06).
 */
function updateFullFromPartial(host: Mutable<EmbedHostState>, partial: PartialEmbedHost): void {
  const full = host.get();
  if (isVideo(full) && isVideo(partial) && full.kind === partial.kind) {
    updateVideoFromPartial(full.embed, partial.embed);
    return;
  }
  if (!isVideo(full) && !isVideo(partial) && full.kind === partial.kind && !["GoogleDoc", "GoogleForm", "GoogleSlide"].includes(full.kind)) {
    updateUrlFromPartial(full.embed, partial.embed);
    return;
  }
  const replacement = fullEmbedHost(partial);
  if (replacement.ok) host.set(replacement.value);
}

const isVideo = <H extends { readonly kind: string }>(host: H): host is Extract<H, { readonly kind: VideoHostKind }> => host.kind === "Youtube" || host.kind === "Vimeo";

/** A text in the link field: the link when it can be read, otherwise none. */
export function setLink<T>(state: EmbedSelectState<T>, url: Mutable<string | null>, link: Result<string, string>): void {
  url.set(link.ok ? link.value : null);
  onEmbedValueChange(state);
}

/** The "Clip video" checkbox. Off clears the times and saves; on only shows their fields. */
export function setClip<T>(state: EmbedSelectState<T>, { clip, startAt, endAt }: PartialVideoEmbed, isOn: boolean): void {
  if (!isOn) {
    startAt.set(null);
    endAt.set(null);
    onEmbedValueChange(state);
  }
  clip.set(isOn);
}

export function setTime<T>(state: EmbedSelectState<T>, time: Mutable<number | null>, value: number | null): void {
  time.set(value === null ? null : toU32(value));
  onEmbedValueChange(state);
}

/**
 * Legacy behavior: a time that is no whole number of seconds is an uncaught error and changes nothing; one below zero
 * becomes a very large one
 * (frontend/apps/crates/components/src/module/_groups/design/edit/embed/select/embeds/youtube.rs:89-93, PB-Q-embed-28).
 */
function toU32(value: number): number {
  if (!Number.isSafeInteger(value)) throw new Error("called `Result::unwrap_throw()` on an `Err` value");
  return value >>> 0;
}
