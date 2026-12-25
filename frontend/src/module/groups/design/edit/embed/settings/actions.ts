// The options of a YouTube embed (components/src/module/_groups/design/edit/embed/settings/actions.rs). Each click saves.
// Consumers: settings.tsx. Cases: settings.test.tsx.
import type { DoneAction } from "../../../../../../contract/index";
import type { VideoEmbed } from "../../../../../systems/stickers/embed/types/video";
import { callChange } from "../../../../../systems/stickers/state";
import type { EmbedSettingsState } from "./state";

/** toggle_captions, toggle_muted, toggle_autoplay. */
export function toggleOption<T>({ stickers }: EmbedSettingsState<T>, youtube: VideoEmbed, option: "captions" | "muted" | "autoplay"): void {
  youtube[option].update((isOn) => !isOn);
  callChange(stickers);
}

/**
 * The chosen action again takes it back.
 * Legacy behavior: null saves also when it is null already
 * (frontend/apps/crates/components/src/module/_groups/design/edit/embed/settings/actions.rs:24-37, PB-Q-embed-19).
 */
export function setUnsetNextAction<T>({ stickers }: EmbedSettingsState<T>, { doneAction }: VideoEmbed, action: DoneAction | null): void {
  doneAction.set(doneAction.get() === action ? null : action);
  callChange(stickers);
}
