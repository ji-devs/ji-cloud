// A duration, typed as hours and minutes (elements/src/core/inputs/primitives/hours-minutes.ts).
// Consumer: the publish page of a course. Cases: input-hours-minutes.test.tsx.
//
// Legacy behavior:
// - elements/src/core/inputs/primitives/hours-minutes.ts:3,82-103 (PB-T108-hours-of-24-minutes): an hour counts 24
//   minutes, both ways.
// - elements/src/core/inputs/primitives/hours-minutes.ts:50-71,105-113 (PB-T108-hours-of-24-minutes): it logs every update
//   and input; clearing one field makes the caller's value empty, which also forgets the other field's number.
import type { JSX } from "@solidjs/web";
import { createMutable } from "../../lib/mutable";
import { routedEffect } from "../../lib/routed";
import { hostAttrs, type HostProps } from "../host";
import styles from "./input-hours-minutes.module.css";

const HOUR = 24;

export interface InputHoursMinutesProps {
  /** null shows empty fields. */
  value?: number | null | undefined;
  /** At each input: the duration, or null while a field is empty. */
  onInputNumber?: ((detail: { value: number | null }) => void) | undefined;
  host?: HostProps | undefined;
}

type InputEventOf = { readonly currentTarget: HTMLInputElement };

function readNumber({ currentTarget: { valueAsNumber } }: InputEventOf): number | undefined {
  return Number.isNaN(valueAsNumber) ? undefined : valueAsNumber;
}

export function InputHoursMinutes(props: InputHoursMinutesProps): JSX.Element {
  const root = hostAttrs("InputHoursMinutes", styles["host"], () => props.host);
  const hours = createMutable<number | undefined>(undefined);
  const minutes = createMutable<number | undefined>(undefined);
  routedEffect(
    () => props.value,
    (value, prev) => {
      // The same value again keeps what was typed so far, also half a duration.
      if (value === undefined || value === prev) return;
      console.log("updated");
      minutes.setNeq(value === null ? undefined : value % HOUR);
      hours.setNeq(value === null ? undefined : Math.floor(value / HOUR));
    },
  );
  const report = (): void => {
    const [h, m] = [hours.get(), minutes.get()];
    console.log(h, m);
    if (h === undefined || m === undefined) {
      props.onInputNumber?.({ value: null });
      return;
    }
    console.log(true);
    props.onInputNumber?.({ value: h * HOUR + m });
  };
  const onHours = (event: InputEventOf): void => {
    console.log(event.currentTarget.valueAsNumber);
    hours.setNeq(readNumber(event));
    console.log(hours.get());
    report();
  };
  const onMinutes = (event: InputEventOf): void => {
    minutes.setNeq(readNumber(event));
    report();
  };
  return (
    <span {...root}>
      <input data-shadow data-field="hours" class={[styles["input"], styles["hours"]]} type="number" form="" min="0" placeholder="HH" defaultValue={String(hours.signal() ?? "")} onInput={onHours} />
      :
      <input
        data-shadow
        data-field="minutes"
        class={[styles["input"], styles["minutes"]]}
        type="number"
        form=""
        max="59"
        min="0"
        placeholder="MM"
        defaultValue={minutes.signal()?.toString().padStart(2, "0") ?? ""}
        onInput={onMinutes}
      />
      H
    </span>
  );
}
