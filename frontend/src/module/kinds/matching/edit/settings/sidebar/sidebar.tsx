// Matching's Play Settings tab: which side is on top, the pairs of a round, the rounds and the time limit.
//
// Owns: entry/module/matching/edit/src/settings/sidebar/dom.rs.
// Consumers: ../../state.ts.
// Cases: sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSidebarSettingsState } from "../../../../../groups/cards/edit/kind/settings/sidebar/state";
import { createSettingsButton, createSettingsValue } from "../../../../../shell/edit/settings/button/state";
import { Settings } from "../../../../../shell/edit/settings/settings";
import { moduleSettingsLine, type ModuleSettings } from "../../../../../shell/edit/settings/state";
import type { Base } from "../state";
import { setHasTimeLimit, setNChoices, setNRounds, setTimeLimit, toggleSwap } from "./actions";

/** The type of n_choices. */
const U8_MAX = 255;

export interface SidebarSettingsProps {
  base: Base;
}

export function SidebarSettings(props: SidebarSettingsProps): JSX.Element {
  const state = createSidebarSettingsState(props.base);
  const { swap, nChoices, nRounds, hasTimeLimit, timeLimit } = state.settings;
  const always = (): boolean => true;
  const moduleSettings: ModuleSettings = {
    lines: [
      moduleSettingsLine("game-display", [
        createSettingsButton({ kind: "swap", active: () => swap.signal(), onClick: () => toggleSwap(state) }),
        // Assess & Review JIGs always play 4 cards a round.
        state.base.assessReview
          ? undefined
          : createSettingsButton({
              kind: "n_pairs-alt",
              active: always,
              value: createSettingsValue({ value: nChoices.get(), max: U8_MAX, onChange: (value) => setNChoices(state, value) }),
            }),
      ]),
      moduleSettingsLine("rounds", [
        createSettingsButton({
          kind: "rounds",
          active: always,
          // Shares the setting, so a value clamped to the questions per play shows.
          value: createSettingsValue({ value: nRounds, onChange: (value) => setNRounds(state, value) }),
        }),
      ]),
      moduleSettingsLine("time-limit", [
        createSettingsButton({ kind: "time-limit-off", active: () => !hasTimeLimit.signal(), onClick: () => setHasTimeLimit(state, false) }),
        createSettingsButton({
          kind: "time-limit",
          active: () => hasTimeLimit.signal(),
          value: createSettingsValue({ value: timeLimit.get(), onChange: (value) => setTimeLimit(state, value) }),
          onClick: () => setHasTimeLimit(state, true),
        }),
      ]),
    ],
  };
  return <Settings state={moduleSettings} />;
}
