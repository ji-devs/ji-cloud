// The sounds of the Soundboard and its end (entry/module/legacy/play/src/base/activities/soundboard/actions.rs).
// Consumers: state.ts, soundboard.tsx. Cases: soundboard.test.tsx.
import { logInfo } from "../../../../../shell/play/log";
import { allowStageClick, jump, navigate } from "../../actions";
import { playBackground, playClipOnEnded } from "../../audio/actions";
import { activityMediaUrl } from "../../state";
import { fadeOut, jumpIn } from "../common/hotspot/actions";
import type { Soundboard, SoundboardItem } from "./state";

export function start(state: Soundboard): void {
  const { base, raw } = state;
  allowStageClick(base);
  if (raw.audio_filename === undefined) finishIntro(state);
  else playClipOnEnded(base.audio, activityMediaUrl(base, raw.audio_filename), () => finishIntro(state));
}

// Legacy behavior: entry/module/legacy/play/src/base/activities/soundboard/actions.rs:29 (PB-Q-legacy-31): the background sound plays on for as long as the slide does.
function finishIntro(state: Soundboard): void {
  const { base, raw } = state;
  if (raw.bg_audio_filename !== undefined) playBackground(base.audio, activityMediaUrl(base, raw.bg_audio_filename));
  if (raw.show_hints) state.phase.setNeq("Hints");
  else finishHints(state);
}

export function finishHints(state: Soundboard): void {
  allowStageClick(state.base);
  state.phase.setNeq("Playing");
}

// Legacy behavior: entry/module/legacy/play/src/base/activities/soundboard/actions.rs:46-49 (PB-Q-legacy-09): an area can be clicked while the intro plays, or before the
// start; its sound cuts the intro, and then neither the background sound nor the hints come.
export function clickItem(state: Soundboard, item: SoundboardItem): void {
  const { base, items, phase } = state;
  phase.setNeq("Playing");
  if (!item.isRevealed.get()) logInfo("first time!");
  item.isRevealed.set(true);
  for (const other of items) {
    other.hotspot.tooltip.set(undefined);
    if (other !== item) fadeOut(other.hotspot);
  }
  jumpIn(item.hotspot);
  const { text, audio_filename: file } = item.raw;
  item.hotspot.tooltip.set(text === undefined ? undefined : { text });
  if (file === undefined) {
    logInfo("no sound!");
    goOnFrom(state, item);
    return;
  }
  playClipOnEnded(base.audio, activityMediaUrl(base, file), () => {
    logInfo("clip ended!");
    fadeOut(item.hotspot);
    goOnFrom(state, item);
  });
}

function goOnFrom({ base, items }: Soundboard, item: SoundboardItem): void {
  const { jump_index: index } = item.raw;
  if (index !== undefined) jump(base, index);
  else if (items.every(({ isRevealed }) => isRevealed.get())) {
    logInfo("finished all, going next");
    navigate(base, "Next");
  }
}
