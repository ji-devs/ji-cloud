// What the background dialog's buttons do.
//
// Owns: components/src/module/_groups/design/edit/theme_background/custom_background/actions.rs, and the tab click of dom.rs.
// Consumers: ./custom-background.tsx.
// Cases: ../theme-background.test.tsx.
import { deleteLayer } from "../../../../../systems/backgrounds/actions";
import { dropImageSearch } from "../../../../../systems/image-search/state";
import { createTab, type CustomBackgroundState, type CustomBackgroundTabKind } from "./state";

/**
 * Legacy behavior: components/src/backgrounds/actions.rs:11-14 (PB-T107-overlay-clear-push): pushes to the history also when
 * there is no overlay, so an undo step can change nothing.
 */
export function removeOverlay({ base }: CustomBackgroundState): void {
  deleteLayer(base.getBackgrounds(), "Two");
}

/** The tab it replaces ends with its search. */
export function openTab(state: CustomBackgroundState, kind: CustomBackgroundTabKind): void {
  dropImageSearch(state.tab.replace(createTab(state.base, kind)).images);
}
