// What the play settings change: the highlight of the areas at the start, and when the activity ends.
//
// Owns: entry/module/tapping-board/edit/src/base/sidebar/step_4/play_settings/actions.rs. Both save also when nothing changed.
// Consumers: ./play-settings.tsx. Cases: play-settings.test.tsx.
import type { PlaySettingsNext, TappingBoardPlaySettingsHint } from "../../../../../../../../contract/index";
import { modifyContent, type Base } from "../../../state";

export function setHint({ playSettings, history }: Base, hint: TappingBoardPlaySettingsHint): void {
  playSettings.hint.set(hint);
  modifyContent(history, (content) => {
    content.play_settings.hint = hint;
  });
}

export function setNext({ playSettings, history }: Base, next: PlaySettingsNext): void {
  playSettings.next.set(next);
  modifyContent(history, (content) => {
    content.play_settings.next = next;
  });
}
