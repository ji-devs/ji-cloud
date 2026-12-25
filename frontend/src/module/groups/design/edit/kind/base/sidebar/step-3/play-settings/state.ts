// The Play Settings tab of Cover and Poster: nothing but the base, which holds what happens after the module played.
//
// Owns: entry/module/{cover,poster}/edit/src/base/sidebar/step_3/play_settings/state.rs.
// Consumers: ./actions.ts, ../state-cover-poster.ts, the play settings of those kinds.
import type { Mutable } from "../../../../../../../../../lib/mutable";
import type { HistoryState } from "../../../../../../../../shell/edit/history/state";

/** The part of a kind's base that the play settings use. `Next` is the kind's own type. */
export interface BaseWithNext<Next> {
  readonly playSettings: { readonly next: Mutable<Next> };
  readonly history: HistoryState<{ content: { play_settings: { next: Next } } | null }>;
}

export interface PlaySettingsState<Base> {
  readonly base: Base;
}

export function createPlaySettings<Base>(base: Base): PlaySettingsState<Base> {
  return { base };
}
