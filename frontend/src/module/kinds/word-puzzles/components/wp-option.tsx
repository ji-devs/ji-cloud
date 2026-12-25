// One option of a select, with its `selected` attribute as the old elements set it.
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

/**
 * Legacy behavior: only a change of `selected` reaches the select (canvas.ts:165), and as the attribute, which an option the
 * user once picked no longer follows. So a choice the editor drops stays on screen (PB-Q-word-puzzles-01).
 */
export function WpOption(props: WpOptionProps): JSX.Element {
  let option: HTMLOptionElement | undefined;
  routedEffect(
    () => props.selected,
    (isSelected) => {
      option?.toggleAttribute("selected", isSelected);
    },
  );
  return (
    <option ref={(element) => { option = element; }} value={props.value}>
      {props.children}
    </option>
  );
}
