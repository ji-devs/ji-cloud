// What a debug fixture of a card editor can force on the shared part of it.
//
// Owns: components/src/module/_groups/cards/edit/debug.rs. step1_tab and step2_tab are set by the fixtures and read by
// nothing, so they are not here.
// Consumers: groups/cards/edit/state.ts, module/kinds/<card kind>/edit/debug.ts.
import type { MenuTabKind } from "../../../../ui/tabs/state";

export interface DebugSettings {
  /** The first tab of the settings step. */
  readonly step3Tab: MenuTabKind | undefined;
  /** Act as an activity of an Assess & Review JIG. */
  readonly assessReview: boolean;
}

export const NO_DEBUG_SETTINGS: DebugSettings = { step3Tab: undefined, assessReview: false };
