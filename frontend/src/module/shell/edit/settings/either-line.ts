// A line of the settings step with a choice of two: a button for no, and one for yes.
//
// Consumers: groups/wheel/edit/settings-lines.tsx, the settings of the Alef-Bet Wheel and of the Dig Site. Cases: the
// tests of their editors.
import type { Component } from "solid-js";
import { createSettingsButton, type SettingsButtonKind } from "./button/state";
import { moduleSettingsLineWithLabel, type ModuleSettingsLine } from "./state";

/** A button with a drawing of its own. */
export const drawn = (id: string, label: string, Icon: Component): SettingsButtonKind => ({ kind: undefined, id, label, Icon });

export interface SwitchOptions {
  readonly label: string;
  /** Reactive. */
  readonly isOn: () => boolean;
  readonly onChange: (isOn: boolean) => void;
}

export function eitherLine({ label, isOn, onChange, off, on }: SwitchOptions & { readonly off: SettingsButtonKind; readonly on: SettingsButtonKind }): ModuleSettingsLine {
  const button = (kind: SettingsButtonKind, value: boolean) => createSettingsButton({ kind, active: () => isOn() === value, onClick: () => onChange(value) });
  return moduleSettingsLineWithLabel(label, [button(off, false), button(on, true)]);
}
