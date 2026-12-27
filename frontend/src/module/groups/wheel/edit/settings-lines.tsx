// The lines that the settings of the wheels share: English or not, how many questions, and how many tries.
//
// Consumers: the wheel kinds' edit/base/sidebar/play-settings.tsx. Cases: the tests of their editors.
import type { JSX } from "@solidjs/web";
import { untrack, type Component } from "solid-js";
import { createSettingsButton, createSettingsValue, customKind, type SettingsButtonKind } from "../../../shell/edit/settings/button/state";
import { moduleSettingsLineWithLabel, type ModuleSettingsLine } from "../../../shell/edit/settings/state";

const STR_HEBREW_ONLY = "Hebrew only";
const STR_WITH_ENGLISH = "with English";
const STR_NO_LIMIT = "no limit";
const STR_LIMITED = "limited";

const MAX_TRIES = 6;
const DEFAULT_TRIES = 3;

const HEBREW = "\u05d1\u05bc\u05b8";
const ENGLISH = "ba";

/** Text on the 64 × 64 tile of a settings button. */
export function IconText(props: { readonly y: number; readonly size: number; readonly children: string }): JSX.Element {
  return (
    <text x="32" y={props.y} fill="currentColor" font-family="'Noto Sans Hebrew', Poppins, sans-serif" font-size={String(props.size)} font-weight="700" text-anchor="middle">
      {props.children}
    </text>
  );
}

const HebrewIcon = (): JSX.Element => <IconText y={43} size={34}>{HEBREW}</IconText>;

const EnglishIcon = (): JSX.Element => (
  <>
    <IconText y={31} size={26}>{HEBREW}</IconText>
    <IconText y={54} size={18}>{ENGLISH}</IconText>
  </>
);

/** A button with a drawing of its own. */
export const drawn = (id: string, label: string, Icon: Component): SettingsButtonKind => ({ kind: undefined, id, label, Icon });

interface SwitchOptions {
  readonly label: string;
  /** Reactive. */
  readonly isOn: () => boolean;
  readonly onChange: (isOn: boolean) => void;
}

export function eitherLine({ label, isOn, onChange, off, on }: SwitchOptions & { readonly off: SettingsButtonKind; readonly on: SettingsButtonKind }): ModuleSettingsLine {
  const button = (kind: SettingsButtonKind, value: boolean) => createSettingsButton({ kind, active: () => isOn() === value, onClick: () => onChange(value) });
  return moduleSettingsLineWithLabel(label, [button(off, false), button(on, true)]);
}

export const showEnglishLine = (options: SwitchOptions): ModuleSettingsLine =>
  eitherLine({ ...options, off: drawn("hebrew-only", STR_HEBREW_ONLY, HebrewIcon), on: drawn("with-english", STR_WITH_ENGLISH, EnglishIcon) });

export interface NumberLineOptions {
  readonly label: string;
  /** What there are so many of, on the button. */
  readonly button: string;
  readonly max: number;
  /** One and many. */
  readonly unit: readonly [string, string];
  readonly value: number;
  readonly onChange: (value: number) => void;
}

export function numberLine({ label, button, max, unit, value: first, onChange }: NumberLineOptions): ModuleSettingsLine {
  const value = createSettingsValue({
    value: Math.min(max, first),
    onChange,
    labelTemplate: { prefix: "Each play has", postfixSingular: unit[0], postfixPlural: unit[1] },
    inputKind: { Select: max },
    max,
  });
  return moduleSettingsLineWithLabel(label, [createSettingsButton({ kind: customKind("rounds", button), active: () => true, value })]);
}

export interface TriesLineOptions {
  readonly label: string;
  /** Reactive. null: no limit. */
  readonly tries: () => number | null;
  readonly onChange: (tries: number | null) => void;
}

export function limitedTriesLine({ label, tries, onChange }: TriesLineOptions): ModuleSettingsLine {
  let limit = untrack(tries) ?? DEFAULT_TRIES;
  const value = createSettingsValue({
    value: limit,
    onChange: (wanted) => {
      limit = wanted;
      onChange(limit);
    },
    labelTemplate: { prefix: "Allow", postfixSingular: "try", postfixPlural: "tries" },
    inputKind: { Select: MAX_TRIES },
    max: MAX_TRIES,
  });
  return moduleSettingsLineWithLabel(label, [
    createSettingsButton({ kind: customKind("no-limit", STR_NO_LIMIT), active: () => tries() === null, onClick: () => onChange(null) }),
    createSettingsButton({ kind: customKind("attempts", STR_LIMITED), active: () => tries() !== null, value, onClick: () => onChange(limit) }),
  ]);
}
