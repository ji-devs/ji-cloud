// The Play Settings tab: whether the places to drop are highlighted at the start, and the time limit.
//
// Owns: entry/module/drag-drop/edit/src/base/sidebar/step_4/play_settings/dom.rs.
// Consumers: ../step-4.tsx. Cases: play-settings.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import type { PlaySettingsState } from "../../../../../../../groups/design/edit/kind/base/sidebar/step-4/play-settings/state";
import { createSettingsButton, createSettingsValue } from "../../../../../../../shell/edit/settings/button/state";
import { Settings } from "../../../../../../../shell/edit/settings/settings";
import { moduleSettingsLine, moduleSettingsLineWithLabel, type ModuleSettings } from "../../../../../../../shell/edit/settings/state";
import type { Base } from "../../../state";
import { setHasTimeLimit, setHint, setTimeLimit } from "./actions";

const STR_HIGHLIGHT = "Highlight area to drop items:";

export function PlaySettings(props: { readonly state: PlaySettingsState<Base> }): JSX.Element {
  const { base } = untrack(() => props.state);
  const { hint, hasTimeLimit, timeLimit } = base.playSettings;
  const settings: ModuleSettings = {
    lines: [
      moduleSettingsLineWithLabel(STR_HIGHLIGHT, [
        createSettingsButton({ kind: "highlight-off", active: () => hint.signal() === "None", onClick: () => setHint(base, "None") }),
        createSettingsButton({ kind: "highlight", active: () => hint.signal() === "Highlight", onClick: () => setHint(base, "Highlight") }),
      ]),
      moduleSettingsLine("time-limit", [
        createSettingsButton({ kind: "time-limit-off", active: () => !hasTimeLimit.signal(), onClick: () => setHasTimeLimit(base, false) }),
        createSettingsButton({
          kind: "time-limit",
          active: () => hasTimeLimit.signal(),
          value: createSettingsValue({ value: timeLimit.get(), onChange: (value) => setTimeLimit(base, value) }),
          onClick: () => setHasTimeLimit(base, true),
        }),
      ]),
    ],
  };
  return <Settings state={settings} />;
}
