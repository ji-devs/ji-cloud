// Card Quiz's Play Settings tab: the choices of a round, the sides, the rounds and the time limit.
//
// Owns: entry/module/card-quiz/edit/src/settings/sidebar/dom.rs.
// Consumers: ../../state.ts.
// Cases: sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSidebarSettingsState } from "../../../../../groups/cards/edit/kind/settings/sidebar/state";
import type { RoundsExtra } from "../../../../../groups/cards/edit/kind/settings/state";
import type { CardsBase } from "../../../../../groups/cards/edit/state";
import { createSettingsButton, createSettingsValue } from "../../../../../shell/edit/settings/button/state";
import { Settings } from "../../../../../shell/edit/settings/settings";
import { moduleSettingsLine, type ModuleSettings } from "../../../../../shell/edit/settings/state";
import type { RawData } from "../../../body";
import { setHasTimeLimit, setNChoices, setNRounds, setTimeLimit, toggleSwap } from "./actions";

/** n_choices is a u8. */
const U8_MAX = 255;

export interface SidebarSettingsProps {
  base: CardsBase<RawData, RoundsExtra>;
}

export function SidebarSettings(props: SidebarSettingsProps): JSX.Element {
  const state = createSidebarSettingsState(props.base);
  const { nChoices, swap, nRounds, timeLimit, hasTimeLimit } = state.settings;

  const moduleSettings: ModuleSettings = {
    // Differs from matching: entry/module/card-quiz/edit/src/settings/sidebar/dom.rs:12-35: the choices come first, and are
    // there in an Assess & Review JIG too.
    lines: [
      moduleSettingsLine("game-display", [
        createSettingsButton({
          kind: "n_choices",
          active: () => true,
          value: createSettingsValue({ value: nChoices.get(), max: U8_MAX, onChange: (value) => setNChoices(state, value) }),
        }),
        createSettingsButton({ kind: "swap", active: () => swap.signal(), onClick: () => toggleSwap(state) }),
      ]),
      moduleSettingsLine("rounds", [
        createSettingsButton({
          kind: "rounds",
          active: () => true,
          // Shares the setting, so that a number kept inside the questions per play shows.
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
