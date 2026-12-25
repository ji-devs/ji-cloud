// The Play Settings tab of the Cover editor: whether the student goes on with a click or when the audio has ended.
//
// Owns: entry/module/cover/edit/src/base/sidebar/step_3/play_settings/dom.rs.
// Consumers: ../../sidebar.tsx. Cases: play-settings.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import type { CoverNext } from "../../../../../../../../contract/index";
import { createMutable } from "../../../../../../../../lib/mutable";
import { routedEffect } from "../../../../../../../../lib/routed";
import { defaultCoverPlaySettings } from "../../../../../../../../lib/module-body/cover";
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
  const tooltip = createMutable<string | undefined>(undefined);

  // Legacy behavior: play_settings/dom.rs:37-42 (PB-Q-cover-05): the audio that is gone takes "after audio" with it only while
  // this tab is open; until then the module stays saved with it.
  routedEffect(
    () => audio.signal() === null && playSettings.next.signal() === "AfterAudio",
    (hasLostAudio) => {
      if (hasLostAudio) setNext(state, defaultCoverPlaySettings().next);
    },
  );

  /**
   * Reactive: the choice that is shown.
   * Differs from poster: cover/edit/src/base/sidebar/step_3/play_settings/dom.rs:20-33 (PB-Q-cover-03): Auto is shown as what
   * it does, and stays saved as Auto until the author clicks.
   */
  const shownNext = (): CoverNext => {
    const next = playSettings.next.signal();
    if (next !== "Auto") return next;
    return audio.signal() === null ? "ClickNext" : "AfterAudio";
  };

  const settings: ModuleSettings = {
    lines: [
      moduleSettingsLine("next", [
        createSettingsButton({ kind: "continue-click", active: () => shownNext() === "ClickNext", onClick: () => setNext(state, "ClickNext") }),
        createSettingsButton({
          kind: customKind("continue-automatically", STR_AFTER_AUDIO),
          active: () => shownNext() === "AfterAudio",
          onClick: () => {
            // Legacy behavior: play_settings/dom.rs:65-71 (PB-Q-cover-07): nothing here takes the text back.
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
