// A field for a limit of a day, which can be empty where "no limit" is possible.
//
// Consumers: custom-activities/daily-limits, image-generation. Cases: their tests.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../lib/listen";
import type { Mutable } from "../../lib/mutable";
import { InputWrapper } from "../../ui/input-wrapper/input-wrapper";
import styles from "./limit-field.module.css";

export const STR_NO_LIMIT = "No limit";

/** A whole number from 0 to `max`, or null. */
export function parseLimit(typed: string, max: number): number | null {
  const digits = typed.trim().replaceAll(",", "");
  return /^[0-9]+$/.test(digits) && Number(digits) <= max ? Number(digits) : null;
}

export function LimitField(props: { label: string; value: Mutable<string>; placeholder?: string }): JSX.Element {
  return (
    <InputWrapper label={props.label} host={{ class: styles["limit"] }}>
      <input type="text" inputmode="numeric" placeholder={props.placeholder} value={props.value.signal()} ref={(element) => onCapture("input", () => props.value.setNeq(element.value))(element)} />
    </InputWrapper>
  );
}
