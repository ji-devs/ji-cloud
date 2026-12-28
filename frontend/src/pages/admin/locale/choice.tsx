// One option of the localization table's selects: chosen when it is made, and the admin's from then on. Consumers:
// locale-outer.tsx, table-headers.tsx, entry-row.tsx.
import type { JSX } from "@solidjs/web";

export interface ChoiceProps {
  value: string;
  /** Read once. */
  selected: boolean;
  text?: string | undefined;
}

export function Choice(props: ChoiceProps): JSX.Element {
  return <option value={props.value} ref={(element) => { element.selected = props.selected; }}>{props.text}</option>;
}
