// The changes of Card Quiz's settings, each an undo step.
//
// Owns: entry/module/card-quiz/edit/src/settings/sidebar/actions.rs.
// Consumers: ./sidebar.tsx.
// Cases: actions.test.ts.
import type { CardQuizPlayerSettings } from "../../../../../../contract/index";
import type { SidebarSettingsState } from "../../../../../groups/cards/edit/kind/settings/sidebar/state";
import { clampPerPlay, refreshPerPlay } from "../../../../../groups/cards/edit/state";
import type { RawData } from "../../../body";

type State = SidebarSettingsState<RawData>;

function pushSettings({ base }: State, modify: (settings: CardQuizPlayerSettings) => void): void {
  base.history.pushModify((raw) => {
    if (raw.content !== null) modify(raw.content.player_settings);
  });
}

/**
 * Differs from matching: entry/module/card-quiz/edit/src/settings/sidebar/actions.rs:4-12: it applies in an Assess & Review
 * JIG too, and the questions per play do not depend on it.
 */
export function setNChoices(state: State, nChoices: number): void {
  state.settings.nChoices.setNeq(nChoices);
  pushSettings(state, (settings) => {
    settings.n_choices = nChoices;
  });
}

export function toggleSwap(state: State): void {
  const swap = !state.settings.swap.get();
  state.settings.swap.setNeq(swap);
  pushSettings(state, (settings) => {
    settings.swap = swap;
  });
}

/**
 * Differs from matching: entry/module/card-quiz/edit/src/settings/sidebar/actions.rs:27: a round asks one question, so the
 * number itself is kept inside the range of the questions per play.
 */
export function setNRounds(state: State, value: number): void {
  const nRounds = clampPerPlay(state.base, value);
  state.settings.nRounds.setNeq(nRounds);
  pushSettings(state, (settings) => {
    settings.n_rounds = nRounds;
  });
  refreshPerPlay(state.base);
}

export function setHasTimeLimit(state: State, flag: boolean): void {
  const { hasTimeLimit, timeLimit } = state.settings;
  hasTimeLimit.setNeq(flag);
  pushSettings(state, (settings) => {
    settings.time_limit = flag ? timeLimit.get() : null;
  });
}

/** While the limit is off, the number is only kept. */
export function setTimeLimit(state: State, value: number): void {
  const { hasTimeLimit, timeLimit } = state.settings;
  timeLimit.setNeq(value);
  if (!hasTimeLimit.get()) return;
  pushSettings(state, (settings) => {
    settings.time_limit = value;
  });
}
