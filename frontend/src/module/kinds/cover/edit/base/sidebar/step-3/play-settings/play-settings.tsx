// The Play Settings tab of the Cover editor: whether the student goes on with a click or when the audio has ended.
//
// Owns: entry/module/cover/edit/src/base/sidebar/step_3/play_settings/dom.rs.
// Consumers: ../../sidebar.tsx. Cases: play-settings.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import type { CoverNext } from "../../../../../../../../contract/index";
import { createMutable } from "../../../../../../../../lib/mutable";
import { withAfterLink } from "../../../../../../../groups/design/edit/kind/base/sidebar/step-3/play-settings/after-link";
import { setNext } from "../../../../../../../groups/design/edit/kind/base/sidebar/step-3/play-settings/actions";
import type { PlaySettingsState } from "../../../../../../../groups/design/edit/kind/base/sidebar/step-3/play-settings/state";
import { createSettingsButton, customKind } from "../../../../../../../shell/edit/settings/button/state";
import { Settings } from "../../../../../../../shell/edit/settings/settings";
import { moduleSettingsLine, type ModuleSettings } from "../../../../../../../shell/edit/settings/state";
import { hasLinks } from "../../../../../../../systems/stickers/link/state";
import type { Base } from "../../../state";

const STR_AFTER_AUDIO = "after audio";
const STR_NEEDS_AUDIO = "This option available only when you have added audio.";

export function PlaySettings(props: { readonly state: PlaySettingsState<Base> }): JSX.Element {
  const state = untrack(() => props.state);
  const { audio, playSettings } = state.base;
  const tooltip = createMutable<string | undefined>(undefined);

  /**
   * Reactive: the choice that is shown.
   * Differs from poster: cover/edit/src/base/sidebar/step_3/play_settings/dom.rs:20-33 (PB-Q-cover-03): Auto is shown as what
   * it does, and stays saved as Auto until the author clicks. Without audio the cover always waits for a click; the choice
   * is kept for the next audio.
   */
  const shownNext = (): CoverNext => {
    const next = playSettings.next.signal();
    if (audio.signal() === null) return "ClickNext";
    // A page with links waits for the student to pick one.
    if (next === "Auto") return hasLinks(state.base.stickers) ? "ClickNext" : "AfterAudio";
    return next;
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
  return <Settings state={withAfterLink(state.base, settings)} />;
}
