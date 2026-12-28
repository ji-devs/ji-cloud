// The audio of a Cover or a Poster.
//
// Owns: Base::set_audio of entry/module/{cover,poster}/edit/src/base/sidebar/step_2/actions.rs.
// Consumers: the Audio tab of step 2 of those kinds. Cases: step-2.test.tsx.
import type { Audio } from "../../../../../../../../contract/index";
import type { Mutable } from "../../../../../../../../lib/mutable";
import type { HistoryState } from "../../../../../../../shell/edit/history/state";

/** The part of a kind's base that the audio uses. */
export interface BaseWithAudio {
  readonly audio: Mutable<Audio | null>;
  readonly history: HistoryState<{ content: { audio: Audio | null } | null }>;
}

export function setAudio(base: BaseWithAudio, audio: Audio | null): void {
  base.audio.set(audio);
  base.history.pushModify((raw) => {
    if (raw.content !== null) raw.content.audio = audio;
  });
}
