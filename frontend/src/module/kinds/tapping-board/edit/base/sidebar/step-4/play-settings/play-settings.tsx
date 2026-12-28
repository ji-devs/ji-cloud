// The Play Settings tab: whether the areas are highlighted at the start, and whether the activity ends once all were tapped.
//
// Owns: entry/module/tapping-board/edit/src/base/sidebar/step_4/play_settings/dom.rs.
// Consumers: ../step-4.tsx. Cases: play-settings.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import type { PlaySettingsState } from "../../../../../../../groups/design/edit/kind/base/sidebar/step-4/play-settings/state";
import { createSettingsButton } from "../../../../../../../shell/edit/settings/button/state";
import { Settings } from "../../../../../../../shell/edit/settings/settings";
import { moduleSettingsLine, type ModuleSettings } from "../../../../../../../shell/edit/settings/state";
import type { Base } from "../../../state";
import { setHint, setNext } from "./actions";

export function PlaySettings(props: { readonly state: PlaySettingsState<Base> }): JSX.Element {
  const { base } = untrack(() => props.state);
  const { hint, next } = base.playSettings;
  const settings: ModuleSettings = {
    lines: [
      moduleSettingsLine("hint", [
        createSettingsButton({ kind: "highlight-off", active: () => hint.signal() === "None", onClick: () => setHint(base, "None") }),
        createSettingsButton({ kind: "highlight", active: () => hint.signal() === "Highlight", onClick: () => setHint(base, "Highlight") }),
      ]),
      moduleSettingsLine("next", [
        createSettingsButton({ kind: "continue-click", active: () => next.signal() === "Continue", onClick: () => setNext(base, "Continue") }),
        createSettingsButton({ kind: "continue-all", active: () => next.signal() === "SelectAll", onClick: () => setNext(base, "SelectAll") }),
      ]),
    ],
  };
  return <Settings state={settings} />;
}
