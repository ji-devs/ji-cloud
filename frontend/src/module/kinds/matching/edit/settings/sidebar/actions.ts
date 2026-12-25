// The changes of Matching's settings, each an undo step.
//
// Owns: entry/module/matching/edit/src/settings/sidebar/actions.rs.
// Consumers: ./sidebar.tsx.
// Cases: actions.test.ts.
import type { MatchingPlayerSettings } from "../../../../../../contract/index";
import type { SidebarSettingsState } from "../../../../../groups/cards/edit/kind/settings/sidebar/state";
import { clampPerPlay, refreshPerPlay } from "../../../../../groups/cards/edit/state";
import type { RawData } from "../../../body";

type State = SidebarSettingsState<RawData>;

/** The cards of a round of an Assess & Review activity. */
const ASSESS_REVIEW_CHOICES = 4;
const U32_MAX = 0xffff_ffff;

function pushSettings({ base }: State, modify: (settings: MatchingPlayerSettings) => void): void {
  base.history.pushModify((raw) => {
    if (raw.content !== null) modify(raw.content.player_settings);
  });
}

/** Differs from card-quiz: entry/module/matching/edit/src/settings/sidebar/actions.rs:4-17: fixed in an Assess & Review JIG. */
export function setNChoices(state: State, nChoices: number): void {
  if (state.base.assessReview) return;
  state.settings.nChoices.setNeq(nChoices);
  pushSettings(state, (settings) => {
    settings.n_choices = nChoices;
  });
  refreshPerPlay(state.base);
}

export function toggleSwap(state: State): void {
  const swap = !state.settings.swap.get();
  state.settings.swap.setNeq(swap);
  pushSettings(state, (settings) => {
    settings.swap = swap;
  });
}

/**
 * Differs from card-quiz: entry/module/matching/edit/src/settings/sidebar/actions.rs:31-46: in an Assess & Review JIG the
 * questions per play are clamped, and the rounds are groups of four of them.
 * Legacy behavior: actions.rs:33-37 (PB-Q-matching-36): with fewer than four pairs that is no round.
 */
export function setNRounds(state: State, value: number): void {
  const { base, settings } = state;
  const nRounds = base.assessReview
    ? Math.floor(clampPerPlay(base, Math.min(value * ASSESS_REVIEW_CHOICES, U32_MAX)) / ASSESS_REVIEW_CHOICES)
    : value;
  settings.nRounds.setNeq(nRounds);
  pushSettings(state, (saved) => {
    saved.n_rounds = nRounds;
  });
  refreshPerPlay(base);
}

export function setHasTimeLimit(state: State, flag: boolean): void {
  const { hasTimeLimit, timeLimit } = state.settings;
  hasTimeLimit.setNeq(flag);
  pushSettings(state, (settings) => {
    settings.time_limit = flag ? timeLimit.get() : null;
  });
}

/** While the limit is off, the number is only kept. */
export function setTimeLimit(state: State, timeLimit: number): void {
  state.settings.timeLimit.setNeq(timeLimit);
  if (!state.settings.hasTimeLimit.get()) return;
  pushSettings(state, (settings) => {
    settings.time_limit = timeLimit;
  });
}
