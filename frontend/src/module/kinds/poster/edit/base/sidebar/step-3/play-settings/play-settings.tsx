// The Play Settings tab: the poster ends when the student clicks, or after its audio.
//
// Owns: entry/module/poster/edit/src/base/sidebar/step_3/play_settings/dom.rs.
// Consumers: ../step-3.tsx. Cases: play-settings.test.tsx.
//
// Differs from cover: entry/module/cover/edit/src/base/sidebar/step_3/play_settings/dom.rs:20-33: a poster has no automatic
// choice.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { createMutable } from "../../../../../../../../lib/mutable";
import { withAfterLink } from "../../../../../../../groups/design/edit/kind/base/sidebar/step-3/play-settings/after-link";
import { setNext } from "../../../../../../../groups/design/edit/kind/base/sidebar/step-3/play-settings/actions";
import type { PlaySettingsState } from "../../../../../../../groups/design/edit/kind/base/sidebar/step-3/play-settings/state";
import { createSettingsButton, customKind } from "../../../../../../../shell/edit/settings/button/state";
import { Settings } from "../../../../../../../shell/edit/settings/settings";
import { moduleSettingsLine, type ModuleSettings } from "../../../../../../../shell/edit/settings/state";
import type { Base } from "../../../state";

const STR_AFTER_AUDIO = "after audio";
const STR_NEEDS_AUDIO = "This option available only when you have added audio.";

export function PlaySettings(props: { readonly state: PlaySettingsState<Base> }): JSX.Element {
  const state = untrack(() => props.state);
  const { audio, playSettings } = state.base;
  const { next } = playSettings;

  // Without audio the poster always waits for a click; the choice is kept for the next audio.
  const waitsForAudio = (): boolean => next.signal() === "AfterAudio" && audio.signal() !== null;

  // Legacy behavior: play_settings/dom.rs:51-57 (PB-Q-poster-03): nothing here takes the tooltip away again.
  const tooltip = createMutable<string | undefined>(undefined);
  const settings: ModuleSettings = {
    lines: [
      moduleSettingsLine("next", [
        createSettingsButton({ kind: "continue-click", active: () => !waitsForAudio(), onClick: () => setNext(state, "ClickNext") }),
        createSettingsButton({
          kind: customKind("continue-automatically", STR_AFTER_AUDIO),
          active: waitsForAudio,
          onClick: () => {
            if (audio.get() === null) tooltip.setNeq(STR_NEEDS_AUDIO);
            else setNext(state, "AfterAudio");
          },
          tooltip,
        }),
      ]),
    ],
  };
  return <Settings state={withAfterLink(state.base, settings)} />;
}
