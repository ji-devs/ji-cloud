// The answers of Talk or Type (entry/module/legacy/play/src/base/activities/talk_type/actions.rs).
// Consumers: state.ts, talk-type.tsx. Cases: talk-type.test.tsx.
import { logInfo } from "../../../../../shell/play/log";
import { allowStageClick, jump } from "../../actions";
import { playClip, playClipOnEnded, randomNegativeUrl, randomPositiveUrl } from "../../audio/actions";
import { activityMediaUrl } from "../../state";
import type { HintLetters, TalkType, TalkTypeItem } from "./state";

export function start({ base, raw }: TalkType): void {
  allowStageClick(base);
  if (raw.audio_filename !== undefined) playClip(base.audio, activityMediaUrl(base, raw.audio_filename));
}

/** After the last right answer the slide goes on once its sound has ended. */
function praise({ base, raw, items }: TalkType): void {
  if (!items.every(({ phase }) => phase.get() === "Correct")) {
    playClip(base.audio, randomPositiveUrl());
    return;
  }
  logInfo("all finished!");
  playClipOnEnded(base.audio, randomPositiveUrl(), () => jump(base, raw.jump_index));
}

const plain = (text: string): string => text.trim().toLowerCase();

/** Enter in a field. A field that has no answers of its own takes any. */
export function evaluate(state: TalkType, item: TalkTypeItem): void {
  const value = plain(item.value.get());
  if (value === "" || item.phase.get() === "Correct") return;
  const answers = (item.raw.texts ?? []).map(plain).filter((text) => text !== "");
  if (answers.length === 0 || answers.includes(value)) {
    item.phase.set("Correct");
    praise(state);
    return;
  }
  revealLetter(item.hint);
  item.phase.set("Wrong");
  playClip(item.base.audio, randomNegativeUrl());
}

/** Typing takes the colour of a wrong answer away. A right one stays. */
export function type(item: TalkTypeItem, value: string): void {
  if (item.phase.get() === "Correct") return;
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
