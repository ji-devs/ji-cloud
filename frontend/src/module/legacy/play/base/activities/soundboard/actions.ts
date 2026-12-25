// The sounds of the Soundboard and its end (entry/module/legacy/play/src/base/activities/soundboard/actions.rs).
// Consumers: state.ts, soundboard.tsx. Cases: soundboard.test.tsx.
import { logInfo } from "../../../../../shell/play/log";
import { HINT_TIME_MS } from "../../../config";
import { allowStageClick, jump, navigate } from "../../actions";
import { playBackground, playClipOnEnded, randomPositiveUrl, stopClip } from "../../audio/actions";
import { activityMediaUrl } from "../../state";
import { fadeOut, jumpIn } from "../common/hotspot/actions";
import type { Soundboard, SoundboardItem } from "./state";

export function start(state: Soundboard): void {
  const { base, raw } = state;
  allowStageClick(base);
  if (raw.audio_filename === undefined) finishIntro(state);
  else playClipOnEnded(base.audio, activityMediaUrl(base, raw.audio_filename), () => finishIntro(state));
}

function startBackground({ base, raw }: Soundboard): void {
  if (raw.bg_audio_filename !== undefined) playBackground(base.audio, activityMediaUrl(base, raw.bg_audio_filename));
}

function finishIntro(state: Soundboard): void {
  startBackground(state);
  if (state.raw.show_hints) showHints(state);
  else state.phase.setNeq("Playing");
}

function showHints({ items, phase }: Soundboard): void {
  for (const { hotspot } of items) {
    hotspot.tooltip.set(undefined);
    jumpIn(hotspot);
  }
  phase.setNeq("Hints");
}

export function finishHints({ items, phase }: Soundboard): void {
  phase.setNeq("Playing");
  for (const { hotspot, isRevealed } of items) if (isRevealed.get()) fadeOut(hotspot);
}

/** A click in the intro cuts it: the background sound starts, and the hints come after the area's own sound. */
export function clickItem(state: Soundboard, item: SoundboardItem): void {
  const { base, items, phase } = state;
  if (!base.isStageClickAllowed) return;
  clearTimeout(state.readTimer);
  if (phase.get() === "Intro") {
    startBackground(state);
    state.isHintDue = state.raw.show_hints;
  }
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
    stopClip(base.audio);
    // Its text is all there is, so it gets time to be read.
    if (text === undefined) goOnFrom(state, item);
    else state.readTimer = setTimeout(() => goOnFrom(state, item), HINT_TIME_MS);
    return;
  }
  playClipOnEnded(base.audio, activityMediaUrl(base, file), () => {
    logInfo("clip ended!");
    fadeOut(item.hotspot);
    goOnFrom(state, item);
  });
}

function goOnFrom(state: Soundboard, item: SoundboardItem): void {
  const { base, items } = state;
  const { jump_index: index } = item.raw;
  if (index !== undefined) jump(base, index);
  else if (items.every(({ isRevealed }) => isRevealed.get())) {
    logInfo("finished all, going next");
    playClipOnEnded(base.audio, randomPositiveUrl(), () => navigate(base, "Next"));
  } else if (state.isHintDue) {
    state.isHintDue = false;
    showHints(state);
  }
}
