// What the play settings change: the order of the questions, after how many tries the answers are highlighted, the time limit.
//
// Owns: entry/module/find-answer/edit/src/base/sidebar/step_4/play_settings/actions.rs.
// Consumers: ./play-settings.tsx. Cases: play-settings.test.tsx.
import type { Ordering } from "../../../../../../../../contract/index";
import { modifyContent, type Base } from "../../../state";

export function setOrdering({ playSettings, history }: Base, ordering: Ordering): void {
  if (playSettings.ordering.get() === ordering) return;
  playSettings.ordering.set(ordering);
  modifyContent(history, (content) => {
    content.play_settings.ordering = ordering;
  });
}

/** Off keeps the number for when it is on again. */
export function setHasAttemptsLimit({ playSettings, history }: Base, hasAttemptsLimit: boolean): void {
  if (playSettings.hasAttemptsLimit.get() === hasAttemptsLimit) return;
  playSettings.hasAttemptsLimit.set(hasAttemptsLimit);
  modifyContent(history, (content) => {
    content.play_settings.n_attempts = hasAttemptsLimit ? playSettings.nAttempts.get() : null;
  });
}

/** While the limit is off the number is only kept. */
export function setAttemptsLimit({ playSettings, history }: Base, nAttempts: number): void {
  playSettings.nAttempts.setNeq(nAttempts);
  if (!playSettings.hasAttemptsLimit.get()) return;
  modifyContent(history, (content) => {
    content.play_settings.n_attempts = nAttempts;
  });
}

/** Off keeps the number for when it is on again. */
export function setHasTimeLimit({ playSettings, history }: Base, hasTimeLimit: boolean): void {
  if (playSettings.hasTimeLimit.get() === hasTimeLimit) return;
  playSettings.hasTimeLimit.set(hasTimeLimit);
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
