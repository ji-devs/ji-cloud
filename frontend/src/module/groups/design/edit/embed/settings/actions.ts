// The options of a YouTube embed (components/src/module/_groups/design/edit/embed/settings/actions.rs). Each click saves.
// Consumers: settings.tsx. Cases: settings.test.tsx.
import type { DoneAction } from "../../../../../../contract/index";
import type { VideoEmbed } from "../../../../../systems/stickers/embed/types/video";
import { callChange } from "../../../../../systems/stickers/state";
import type { EmbedSettingsState } from "./state";

/**
 * toggle_captions, toggle_muted. A player gets its captions when it is made, so a video that plays on the board goes back
 * to its picture: the next play has them.
 */
export function toggleOption<T>({ stickers, embed }: EmbedSettingsState<T>, youtube: VideoEmbed, option: "captions" | "muted"): void {
  youtube[option].update((isOn) => !isOn);
  if (option === "captions") {
    embed.get()?.playingStarted.setNeq(false);
    embed.get()?.isPlaying.setNeq(false);
  }
  callChange(stickers);
}

/** Whether the video starts by itself. The chosen way again changes nothing. */
export function setAutoplay<T>({ stickers }: EmbedSettingsState<T>, { autoplay }: VideoEmbed, isOn: boolean): void {
  if (autoplay.get() === isOn) return;
  autoplay.set(isOn);
  callChange(stickers);
}

/** What the end of the video does; null waits for a click on Next. The chosen action again changes nothing. */
export function setDoneAction<T>({ stickers }: EmbedSettingsState<T>, { doneAction }: VideoEmbed, action: DoneAction | null): void {
  if (doneAction.get() === action) return;
  doneAction.set(action);
  callChange(stickers);
}
