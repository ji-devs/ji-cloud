// The Play Settings tab: the poster ends when the student clicks, or after its audio.
//
// Owns: entry/module/poster/edit/src/base/sidebar/step_3/play_settings/dom.rs.
// Consumers: ../step-3.tsx. Cases: play-settings.test.tsx.
//
// Differs from cover: entry/module/cover/edit/src/base/sidebar/step_3/play_settings/dom.rs:20-33: a poster has no automatic
// choice, so the buttons show what is saved.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { defaultPosterPlaySettings } from "../../../../../../../../lib/module-body/poster";
import { createMutable } from "../../../../../../../../lib/mutable";
import { routedEffect } from "../../../../../../../../lib/routed";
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

  // Legacy behavior: play_settings/dom.rs:23-28 (PB-Q-poster-01): a poster without audio that still waits for one is only put
  // right, and saved, while this tab is open.
  routedEffect(
    () => audio.signal() === null && next.signal() === "AfterAudio",
    (isWithoutAudio) => {
      if (isWithoutAudio) setNext(state, defaultPosterPlaySettings().next);
    },
  );

  // Legacy behavior: play_settings/dom.rs:51-57 (PB-Q-poster-03): nothing here takes the tooltip away again.
  const tooltip = createMutable<string | undefined>(undefined);
  const settings: ModuleSettings = {
    lines: [
      moduleSettingsLine("next", [
        createSettingsButton({ kind: "continue-click", active: () => next.signal() === "ClickNext", onClick: () => setNext(state, "ClickNext") }),
        createSettingsButton({
          kind: customKind("continue-automatically", STR_AFTER_AUDIO),
          active: () => next.signal() === "AfterAudio",
          onClick: () => {
            if (audio.get() === null) tooltip.setNeq(STR_NEEDS_AUDIO);
            else setNext(state, "AfterAudio");
          },
          tooltip,
        }),
      ]),
    ],
  };
  return <Settings state={settings} />;
}
