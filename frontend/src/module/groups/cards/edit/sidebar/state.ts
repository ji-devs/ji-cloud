// The sidebar of the card editors, as its steps share it: the open tab, which the shell also reads for its header tips.
//
// Owns: components/src/module/_groups/cards/edit/sidebar/state.rs, and what a kind adds to the settings step.
// Consumers: ./sidebar.tsx, the steps, groups/cards/edit/kind/state.ts.
import type { Component } from "solid-js";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import type { MenuTabKind } from "../../../../../ui/tabs/state";
import type { CardsBase, CardsRawData } from "../state";

export interface SidebarState<RawData extends CardsRawData, Extra> {
  readonly base: CardsBase<RawData, Extra>;
  /** The kind's settings, a tab of step 3 (get_settings and render_settings). */
  readonly SidebarSettings: Component<{ base: CardsBase<RawData, Extra> }>;
  readonly tabKind: Mutable<MenuTabKind | undefined>;
  /** Whether the kind has the Feedback tab. */
  readonly hasFeedback: boolean;
  /** Whether the kind's plays are scored, for the bank panel. */
  readonly scored: boolean;
}

export function createSidebarState<RawData extends CardsRawData, Extra>(options: Omit<SidebarState<RawData, Extra>, "tabKind">): SidebarState<RawData, Extra> {
  return { ...options, tabKind: createMutable<MenuTabKind | undefined>(undefined) };
}
