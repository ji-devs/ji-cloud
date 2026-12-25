// The answers of Talk or Type (entry/module/legacy/play/src/base/activities/talk_type/actions.rs).
// Consumers: state.ts, talk-type.tsx. Cases: talk-type.test.tsx.
import { logInfo } from "../../../../../shell/play/log";
import { allowStageClick, jump } from "../../actions";
import { playClip, playClipOnEnded, randomNegativeUrl, randomPositiveUrl } from "../../audio/actions";
import { activityMediaUrl } from "../../state";
import type { HintLetters, TalkType, TalkTypeItem } from "./state";

export function start({ base, raw }: TalkType): void {
  allowStageClick(base);
  if (raw.audio_filename !== undefined) playClipOnEnded(base.audio, activityMediaUrl(base, raw.audio_filename), () => undefined);
}

function evaluateAll({ base, raw, items }: TalkType): void {
  if (!items.every(({ phase }) => phase.get() === "Correct")) return;
  logInfo("all finished!");
  jump(base, raw.jump_index);
}

/** Enter in a field. A field without a list of answers does nothing. */
export function evaluate(state: TalkType, item: TalkTypeItem): void {
  const { texts } = item.raw;
  if (texts === undefined) return;
  const value = item.value.get().toLowerCase();
  if (texts.some((text) => text.toLowerCase() === value)) {
    item.phase.set("Correct");
    playClip(item.base.audio, randomPositiveUrl());
    evaluateAll(state);
    return;
  }
  revealLetter(item.hint);
  item.phase.set("Wrong");
  playClip(item.base.audio, randomNegativeUrl());
}

/** Typing takes the colour away. */
// Legacy behavior: entry/module/legacy/play/src/base/activities/talk_type/dom.rs:73-76 (PB-Q-legacy-13): also that of a right answer, which then counts no more.
export function type(item: TalkTypeItem, value: string): void {
  item.phase.setNeq("Input");
  item.value.setNeq(value);
}

function revealLetter({ letters, hidden }: HintLetters): void {
  const at = hidden.pop();
  const letter = at === undefined ? undefined : letters[at];
  if (letter === undefined) logInfo("out of hints!");
  else letter.isRevealed = true;
}

/** The field has the focus. */
export function playItemAudio({ base, raw }: TalkTypeItem): void {
  if (raw.audio_filename !== undefined) playClip(base.audio, activityMediaUrl(base, raw.audio_filename));
}
