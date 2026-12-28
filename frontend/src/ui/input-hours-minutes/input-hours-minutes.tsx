// A duration, typed as hours and minutes (elements/src/core/inputs/primitives/hours-minutes.ts).
// Consumer: the publish page of a course. Cases: input-hours-minutes.test.tsx.
import type { JSX } from "@solidjs/web";
import { createMutable } from "../../lib/mutable";
import { routedEffect } from "../../lib/routed";
import { hostAttrs, type HostProps } from "../host";
import styles from "./input-hours-minutes.module.css";

const HOUR = 60;

export interface InputHoursMinutesProps {
  /** In minutes; null shows empty fields. */
  value?: number | null | undefined;
  /** At each input: the duration, or null when both fields are empty. */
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
  /** An empty field beside a filled one counts as 0. */
  const total = (): number | null => {
    const [h, m] = [hours.get(), minutes.get()];
    return h === undefined && m === undefined ? null : (h ?? 0) * HOUR + (m ?? 0);
  };
  routedEffect(
    () => props.value,
    (value) => {
      // What the fields say already stays as it was typed.
      if (value === undefined || value === total()) return;
      minutes.setNeq(value === null ? undefined : value % HOUR);
      hours.setNeq(value === null ? undefined : Math.floor(value / HOUR));
    },
  );
  const report = (): void => props.onInputNumber?.({ value: total() });
  const onHours = (event: InputEventOf): void => {
    hours.setNeq(readNumber(event));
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
