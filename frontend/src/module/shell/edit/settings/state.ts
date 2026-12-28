// The settings step's content: lines of buttons.
//
// Owns: ModuleSettings and its lines (components/src/module/_common/edit/settings/state.rs).
// Consumers: settings.tsx; the settings step of the groups and kinds build it. Cases: settings/settings.test.tsx.
import type { SettingsButton } from "./button/state";
import type { LineKind } from "./line/state";

export interface ModuleSettingsLine {
  readonly lineType: { readonly kind: LineKind } | { readonly label: string };
  /** `undefined` keeps the place empty. */
  readonly settings: readonly (SettingsButton | undefined)[];
}

export interface ModuleSettings {
  readonly lines: readonly ModuleSettingsLine[];
}

/** ModuleSettingsLine::new. */
export function moduleSettingsLine(kind: LineKind, settings: ModuleSettingsLine["settings"]): ModuleSettingsLine {
  return { lineType: { kind }, settings };
}

/** ModuleSettingsLine::new_with_label. */
export function moduleSettingsLineWithLabel(label: string, settings: ModuleSettingsLine["settings"]): ModuleSettingsLine {
  return { lineType: { label }, settings };
}
