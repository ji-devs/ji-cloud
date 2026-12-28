// Choosing what a Cover or a Poster does after it played.
//
// Owns: entry/module/{cover,poster}/edit/src/base/sidebar/step_3/play_settings/actions.rs.
// Consumers: the play settings of those kinds. Cases: ../step-3.test.tsx.
import type { BaseWithNext, PlaySettingsState } from "./state";

export function setNext<Next>({ base }: PlaySettingsState<BaseWithNext<Next>>, next: Next): void {
  base.playSettings.next.set(next);
  base.history.pushModify((raw) => {
    if (raw.content !== null) raw.content.play_settings.next = next;
  });
}
