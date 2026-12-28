// The Play Settings tab: the order of the questions, the highlight after some wrong tries, and the time limit of a question.
//
// Owns: entry/module/find-answer/edit/src/base/sidebar/step_4/play_settings/dom.rs.
// Consumers: ../step-4.tsx. Cases: play-settings.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import type { PlaySettingsState } from "../../../../../../../groups/design/edit/kind/base/sidebar/step-4/play-settings/state";
import { createSettingsButton, createSettingsValue, customKind } from "../../../../../../../shell/edit/settings/button/state";
import { Settings } from "../../../../../../../shell/edit/settings/settings";
import { moduleSettingsLine, moduleSettingsLineWithLabel, type ModuleSettings } from "../../../../../../../shell/edit/settings/state";
import type { Base } from "../../../state";
import { setAttemptsLimit, setHasAttemptsLimit, setHasTimeLimit, setOrdering, setTimeLimit } from "./actions";

const STR_HIGHLIGHT = "Highlight correct answer...";
const STR_TIME_LIMIT = "Would you like to set a time limit per question?";
const STR_AFTER_TRIES = "after tries";
const STR_TIME_LIMIT_ON = "Time limit per question";

export function PlaySettings(props: { readonly state: PlaySettingsState<Base> }): JSX.Element {
  const { base } = untrack(() => props.state);
  const { ordering, hasAttemptsLimit, nAttempts, hasTimeLimit, timeLimit } = base.playSettings;
  const settings: ModuleSettings = {
    lines: [
      moduleSettingsLine("ordering", [
        createSettingsButton({ kind: "order", active: () => ordering.signal() === "InOrder", onClick: () => setOrdering(base, "InOrder") }),
        createSettingsButton({ kind: "randomize", active: () => ordering.signal() === "Randomize", onClick: () => setOrdering(base, "Randomize") }),
      ]),
      moduleSettingsLineWithLabel(STR_HIGHLIGHT, [
        createSettingsButton({
          kind: customKind("highlight", STR_AFTER_TRIES),
          active: () => hasAttemptsLimit.signal(),
          value: createSettingsValue({
            value: nAttempts.get(),
            onChange: (value) => setAttemptsLimit(base, value),
            labelTemplate: { prefix: "after", postfixSingular: "try", postfixPlural: "tries" },
            inputKind: "Field",
          }),
          onClick: () => setHasAttemptsLimit(base, true),
        }),
        createSettingsButton({ kind: "highlight-off", active: () => !hasAttemptsLimit.signal(), onClick: () => setHasAttemptsLimit(base, false) }),
      ]),
      moduleSettingsLineWithLabel(STR_TIME_LIMIT, [
        createSettingsButton({ kind: "time-limit-off", active: () => !hasTimeLimit.signal(), onClick: () => setHasTimeLimit(base, false) }),
        createSettingsButton({
          kind: customKind("time-limit", STR_TIME_LIMIT_ON),
          active: () => hasTimeLimit.signal(),
          value: createSettingsValue({ value: timeLimit.get(), onChange: (value) => setTimeLimit(base, value) }),
          onClick: () => setHasTimeLimit(base, true),
        }),
      ]),
    ],
  };
  return <Settings state={settings} />;
}
