// What the play settings change: the highlight of the places at the start, and the time limit.
//
// Owns: entry/module/drag-drop/edit/src/base/sidebar/step_4/play_settings/actions.rs.
// Consumers: ./play-settings.tsx. Cases: play-settings.test.tsx.
import type { DragDropPlaySettingsHint } from "../../../../../../../../contract/index";
import { modifyContent, type Base } from "../../../state";

/** Saves also when the hint is the same. */
export function setHint({ playSettings, history }: Base, hint: DragDropPlaySettingsHint): void {
  playSettings.hint.set(hint);
  modifyContent(history, (content) => {
    content.play_settings.hint = hint;
  });
}

/** Saves also when nothing changed. Off keeps the number for when it is on again. */
export function setHasTimeLimit({ playSettings, history }: Base, hasTimeLimit: boolean): void {
  playSettings.hasTimeLimit.setNeq(hasTimeLimit);
  modifyContent(history, (content) => {
    content.play_settings.time_limit = hasTimeLimit ? playSettings.timeLimit.get() : null;
  });
}

/** In seconds. While the limit is off the number is only kept. */
export function setTimeLimit({ playSettings, history }: Base, timeLimit: number): void {
  playSettings.timeLimit.setNeq(timeLimit);
  if (!playSettings.hasTimeLimit.get()) return;
  modifyContent(history, (content) => {
    content.play_settings.time_limit = timeLimit;
  });
}
