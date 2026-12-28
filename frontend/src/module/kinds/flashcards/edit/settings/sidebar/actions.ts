// The changes of Flashcards' settings, each an undo step.
//
// Owns: entry/module/flashcards/edit/src/settings/sidebar/actions.rs, and state.rs beside it, which holds only the base.
// Consumers: ./sidebar.tsx.
// Cases: actions.test.ts.
import type { DisplayMode, FlashcardsPlayerSettings } from "../../../../../../contract/index";
import { clampPerPlay, refreshPerPlay } from "../../../../../groups/cards/edit/state";
import type { Base } from "../state";

function pushSettings(base: Base, modify: (settings: FlashcardsPlayerSettings) => void): void {
  base.history.pushModify((raw) => {
    if (raw.content !== null) modify(raw.content.player_settings);
  });
}

export function setDisplayMode(base: Base, displayMode: DisplayMode): void {
  base.extra.settings.displayMode.setNeq(displayMode);
  pushSettings(base, (settings) => {
    settings.display_mode = displayMode;
  });
}

/** Never more than the pairs there are. */
export function setViewPairs(base: Base, value: number): void {
  const viewPairs = Math.min(base.pairs.get().length, clampPerPlay(base, value));
  base.extra.settings.viewPairs.setNeq(viewPairs);
  pushSettings(base, (settings) => {
    settings.view_pairs = viewPairs;
  });
  refreshPerPlay(base);
}

export function showAll(base: Base): void {
  const { viewAll } = base.extra.settings;
  if (viewAll.get()) return;
  viewAll.set(true);
  pushSettings(base, (settings) => {
    settings.view_pairs = null;
  });
  refreshPerPlay(base);
}

/** Saves the number that the button shows. */
export function showSome(base: Base): void {
  const { viewAll, viewPairs } = base.extra.settings;
  if (!viewAll.get()) return;
  viewAll.set(false);
  setViewPairs(base, viewPairs.get());
}

export function toggleSwap(base: Base): void {
  const { swap } = base.extra.settings;
  const next = !swap.get();
  swap.setNeq(next);
  pushSettings(base, (settings) => {
    settings.swap = next;
  });
}
