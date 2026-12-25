// The Play Settings tab of the board kinds: nothing but the base that holds the settings.
//
// Owns: entry/module/{drag-drop,find-answer,tapping-board}/edit/src/base/sidebar/step_4/play_settings/state.rs.
// Consumers: kinds/<board kind>/edit/base/sidebar/step-4.

export interface PlaySettingsState<Base> {
  readonly base: Base;
}

export function createPlaySettings<Base>(base: Base): PlaySettingsState<Base> {
  return { base };
}
