// One button of the settings step: its kind, whether it is on, and the number its bubble edits.
//
// Owns: SettingsButton, SettingsValue and the input each kind gets (components/src/module/_common/edit/settings/button/state.rs).
// Consumers: button.tsx; the settings steps of the groups and kinds. Cases: button.test.tsx.
import { createMutable, type Mutable } from "../../../../../lib/mutable";

/** SettingsButtonKind::as_str_id of the plain variants; also the names of the icons. */
export type SettingsButtonId =
  | "attempts"
  | "play-click"
  | "card-double"
  | "card-single"
  | "cards-show-all"
  | "cards-show-some"
  | "continue-all"
  | "continue-automatically"
  | "continue-click"
  | "continue-some"
  | "highlight"
  | "highlight-off"
  | "loop"
  | "mute"
  | "no-limit"
  | "n_choices"
  | "n_pairs"
  | "n_pairs-alt"
  | "order"
  | "randomize"
  | "rounds"
  | "score"
  | "score-off"
  | "swap"
  | "time-limit"
  | "time-limit-off"
  | "video-captions";

/** SettingsButtonKind::Custom: a button with its own label. */
export interface SettingsButtonCustomKind {
  /** The kind it is a variant of, for its icon and input; undefined when it only has an icon name (`id`). */
  readonly kind: SettingsButtonId | undefined;
  readonly id: string;
  readonly label: string;
}

export type SettingsButtonKind = SettingsButtonId | SettingsButtonCustomKind;

/** SettingsButtonKind::custom_kind. */
export function customKind(kind: SettingsButtonId, label: string): SettingsButtonKind {
  return { kind, id: kind, label };
}

/** SettingsButtonKind::as_str_id. */
export function settingsButtonId(kind: SettingsButtonKind): string {
  return typeof kind === "string" ? kind : kind.id;
}

/** InputKind: a text field, or a select of 1 to `Select`. */
export type InputKind = "Field" | { readonly Select: number };

const INPUT_KINDS: Partial<Record<SettingsButtonId, InputKind>> = {
  attempts: { Select: 6 },
  n_choices: { Select: 6 },
  n_pairs: "Field",
  "n_pairs-alt": { Select: 6 },
  "time-limit": "Field",
  "continue-some": "Field",
  rounds: "Field",
  "cards-show-some": "Field",
};

/** get_input_kind: the input of a kind that does not name one. */
export function getInputKind(kind: SettingsButtonKind): InputKind | undefined {
  const id = typeof kind === "string" ? kind : kind.kind;
  return id === undefined ? undefined : INPUT_KINDS[id];
}

/** ValueLabelTemplate: the words around the number in the bubble. */
export interface ValueLabelTemplate {
  readonly prefix: string;
  readonly postfixSingular: string;
  readonly postfixPlural: string;
}

/** SettingsValue. */
export interface SettingsValue {
  /** Reactive: the number as text. */
  text(): string;
  /** handle_event: takes the text of the input. */
  handleEvent(text: string): void;
  readonly labelTemplate: ValueLabelTemplate | undefined;
  readonly inputKind: InputKind | undefined;
}

const U32_MAX = 4294967295;

/** `<unsigned integer>::from_str(..).unwrap_or_default()`. */
function parseUnsigned(text: string, max: number): number {
  if (!/^\+?[0-9]+$/.test(text)) return 0;
  const value = BigInt(text.replace("+", ""));
  return value <= BigInt(max) ? Number(value) : 0;
}

export interface SettingsValueOptions {
  /** The first value (SettingsValue::new), or the Mutable that holds it (new_mutable). */
  value: number | Mutable<number>;
  onChange: (value: number) => void;
  labelTemplate?: ValueLabelTemplate;
  /** Overrides the input of the button's kind. */
  inputKind?: InputKind;
  /** The largest value of the Rust integer type. Default: u32. */
  max?: number;
}

/**
 * SettingsValue::new and new_mutable.
 * Legacy behavior: components/src/module/_common/edit/settings/button/state.rs:153-158 (PB-Q-base-32, PB-Q-shared-board-108):
 * text that is no number of the type is 0, and the change is reported also when the number is the same.
 */
export function createSettingsValue(options: SettingsValueOptions): SettingsValue {
  const current = typeof options.value === "number" ? createMutable(options.value) : options.value;
  return {
    text: () => String(current.signal()),
    handleEvent: (text) => {
      const value = parseUnsigned(text, options.max ?? U32_MAX);
      current.setNeq(value);
      options.onChange(value);
    },
    labelTemplate: options.labelTemplate,
    inputKind: options.inputKind,
  };
}

export interface SettingsButton {
  readonly kind: SettingsButtonKind;
  /** Reactive. */
  active(): boolean;
  readonly value: SettingsValue | undefined;
  readonly onClick: (() => void) | undefined;
  readonly bubbleOpen: Mutable<boolean>;
  readonly tooltip: Mutable<string | undefined>;
}

export interface SettingsButtonOptions {
  kind: SettingsButtonKind;
  active: () => boolean;
  value?: SettingsValue | undefined;
  onClick?: (() => void) | undefined;
  bubbleOpen?: Mutable<boolean> | undefined;
  tooltip?: Mutable<string | undefined> | undefined;
}

/** SettingsButtonBuilder. */
export function createSettingsButton(options: SettingsButtonOptions): SettingsButton {
  return {
    kind: options.kind,
    active: options.active,
    value: options.value,
    onClick: options.onClick,
    bubbleOpen: options.bubbleOpen ?? createMutable(false),
    tooltip: options.tooltip ?? createMutable<string | undefined>(undefined),
  };
}
