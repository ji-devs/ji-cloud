// One option of a select that follows its value.
//
// Owns: the `<option ?selected=...>` of elements/src/module/word-puzzles/edit/{canvas,settings,sidebar}.ts.
// Consumers: edit/base/main/wp-grid-size.tsx, edit/base/sidebar/wp-topic-box.tsx, edit/base/sidebar/wp-settings.tsx.
// Cases: wp-option.test.tsx.
import type { JSX } from "@solidjs/web";
import { routedEffect } from "../../../../lib/routed";

export interface WpOptionProps {
  readonly value: string | number;
  readonly selected: boolean;
  readonly children?: JSX.Element;
}

export function WpOption(props: WpOptionProps): JSX.Element {
  let option: HTMLOptionElement | undefined;
  routedEffect(
    () => props.selected,
    (isSelected) => {
      if (isSelected && option !== undefined) option.selected = true;
    },
  );
  return (
    <option ref={(element) => { option = element; }} value={props.value}>
      {props.children}
    </option>
  );
}
