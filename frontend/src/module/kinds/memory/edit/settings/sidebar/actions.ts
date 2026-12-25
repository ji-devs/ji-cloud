// The changes of Memory's settings, each an undo step.
//
// Owns: entry/module/memory/edit/src/settings/sidebar/actions.rs.
// Consumers: ./sidebar.tsx.
// Cases: actions.test.ts.
import type { MemoryPlayerSettings } from "../../../../../../contract/index";
import { MAX_LIST_WORDS, MIN_LIST_WORDS } from "../../../../../../lib/module-body/cards";
import { clampPerPlay, refreshPerPlay } from "../../../../../groups/cards/edit/state";
import type { Base } from "../state";

function pushSettings(base: Base, modify: (settings: MemoryPlayerSettings) => void): void {
  base.history.pushModify((raw) => {
    if (raw.content !== null) modify(raw.content.player_settings);
  });
}

export function setHasTimeLimit(base: Base, flag: boolean): void {
  const { hasTimeLimit, timeLimit } = base.extra.settings;
  hasTimeLimit.setNeq(flag);
  pushSettings(base, (settings) => {
    settings.time_limit = flag ? timeLimit.get() : null;
  });
}

/** While the limit is off, the number is only kept. */
export function setTimeLimit(base: Base, minutes: number): void {
  const { hasTimeLimit, timeLimit } = base.extra.settings;
  timeLimit.setNeq(minutes);
  if (!hasTimeLimit.get()) return;
  pushSettings(base, (settings) => {
    settings.time_limit = minutes;
  });
}

/** Shows the number of pairs there are, within what a play can show. Saves nothing. */
export function setDefaultPairs(base: Base): void {
  base.extra.settings.pairsToDisplay.setNeq(Math.max(MIN_LIST_WORDS, Math.min(MAX_LIST_WORDS, base.pairs.get().length)));
}

export function showAll(base: Base): void {
  const { showAllPairs } = base.extra.settings;
  if (showAllPairs.get()) return;
  showAllPairs.set(true);
  setDefaultPairs(base);
  pushSettings(base, (settings) => {
    settings.pairs_to_display = null;
  });
  refreshPerPlay(base);
}

/** Saves the number that the button shows. */
export function showSome(base: Base): void {
  const { showAllPairs, pairsToDisplay } = base.extra.settings;
  if (!showAllPairs.get()) return;
  setDefaultPairs(base);
  setPairsToDisplay(base, pairsToDisplay.get());
}

/** Returns whether the teacher asked for more pairs than a play can show and there are that many. */
export function setPairsToDisplay(base: Base, value: number): boolean {
  const { showAllPairs, pairsToDisplay } = base.extra.settings;
  const wanted = clampPerPlay(base, value);
  const count = base.pairs.get().length;
  const isMoreThanMax = wanted > MAX_LIST_WORDS && count > MAX_LIST_WORDS;
  // Legacy behavior: settings/sidebar/actions.rs:76-101 (PB-Q-memory-34): with fewer than two pairs the number is 2.
  const pairs = Math.max(MIN_LIST_WORDS, Math.min(MAX_LIST_WORDS, wanted, count));
  showAllPairs.setNeq(false);
  pairsToDisplay.setNeq(pairs);
  pushSettings(base, (settings) => {
    settings.pairs_to_display = pairs;
  });
  refreshPerPlay(base);
  return isMoreThanMax;
}
