// The state of the Play Settings tab of Matching and Card Quiz: the editor's base, whose settings it changes.
//
// Owns: entry/module/{matching,card-quiz}/edit/src/settings/sidebar/state.rs, which are the same.
// Consumers: module/kinds/{matching,card-quiz}/edit/settings/sidebar.
// Cases: the actions tests of the two kinds.
import type { CardsBase } from "../../../state";
import type { RoundsExtra, RoundsRawData, Settings } from "../state";

export interface SidebarSettingsState<RawData extends RoundsRawData> {
  readonly base: CardsBase<RawData, RoundsExtra>;
  readonly settings: Settings;
}

/** SidebarSettings::new. */
export function createSidebarSettingsState<RawData extends RoundsRawData>(base: CardsBase<RawData, RoundsExtra>): SidebarSettingsState<RawData> {
  return { base, settings: base.extra.settings };
}
