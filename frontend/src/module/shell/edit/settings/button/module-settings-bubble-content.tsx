// The sentence in a settings bubble: words, the input, and the unit in the singular or the plural.
//
// Owns: elements/src/module/_common/edit/widgets/settings/bubble-content.ts. Consumers: button.tsx.
// Legacy behavior: bubble-content.ts:31 (PB-Q-memory-11): the time limit is labelled in seconds.
// Cases: button.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../../ui/host";
import styles from "./module-settings-bubble-content.module.css";
import type { ValueLabelTemplate } from "./state";

const STR_LABEL: ReadonlyMap<string, string> = new Map([
  ["attempts", "Player gets"],
  ["continue-some", "of"],
  ["rounds", "Complete"],
  ["n_choices", "Display"],
  ["n_pairs", "Display"],
  ["n_pairs-alt", "Display"],
  ["cards-show-some", "Display"],
]);

const STR_LABEL_SUFFIX: ReadonlyMap<string, readonly [string, string]> = new Map<string, readonly [string, string]>([
  ["attempts", ["try", "tries"]],
  ["time-limit", ["second", "seconds"]],
  ["continue-some", ["item", "items"]],
  ["rounds", ["page", "pages"]],
  ["n_choices", ["choice", "choices"]],
  ["n_pairs", ["pair", "pairs"]],
  ["n_pairs-alt", ["pair", "pairs"]],
  ["cards-show-some", ["pair", "pairs"]],
]);

export interface ModuleSettingsBubbleContentProps {
  /** The id of the button's kind. Default "attempts". */
  readonly kind?: string | undefined;
  /** Replaces the words of the kind. */
  readonly valueLabelTemplate?: ValueLabelTemplate | undefined;
  /** The number, as text. */
  readonly value?: string | undefined;
  /** The input. */
  readonly children?: JSX.Element;
  readonly host?: HostProps | undefined;
}

export function ModuleSettingsBubbleContent(props: ModuleSettingsBubbleContentProps): JSX.Element {
  const kind = (): string => props.kind ?? "attempts";
  const label = (): string | undefined => props.valueLabelTemplate?.prefix ?? STR_LABEL.get(kind());
  const suffixes = (): readonly [string, string] | undefined => {
    const template = props.valueLabelTemplate;
    return template === undefined ? STR_LABEL_SUFFIX.get(kind()) : [template.postfixSingular, template.postfixPlural];
  };
  const isPlural = (): boolean => Number(props.value) > 1;
  const root = hostAttrs("ModuleSettingsBubbleContent", styles["host"], () => props.host);
  return (
    <span {...root}>
      <Show when={label()}>{(text) => <span class={[styles["word"], styles["prefix"]]}>{text()}</span>}</Show>
      {props.children}
      <Show when={suffixes()}>{(words) => <span class={styles["word"]}>{isPlural() ? words()[1] : words()[0]}</span>}</Show>
    </span>
  );
}
