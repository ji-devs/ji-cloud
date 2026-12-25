// A time in seconds, typed as minutes and seconds (elements/src/core/inputs/primitives/minutes-seconds.ts).
// Consumers: the start and end of a YouTube clip (module/groups/design/edit/embed).
// Cases: input-minutes-seconds.test.tsx.
import type { JSX } from "@solidjs/web";
import { routedEffect } from "../../lib/routed";
import { hostAttrs, type HostProps } from "../host";
import styles from "./input-minutes-seconds.module.css";

const MINUTE = 60;

export interface InputMinutesSecondsProps {
  /** Seconds; null shows empty fields. */
  value?: number | null | undefined;
  /** At each input: the time, or null while both fields are empty; one empty field counts as 0. Not limited: 75 seconds count, and a fraction too. */
  onInputNumber?: ((detail: { value: number | null }) => void) | undefined;
  host?: HostProps | undefined;
}

/** An empty field, or what is no number yet, counts as nothing. */
const typed = (field: HTMLInputElement): number | undefined => (Number.isNaN(field.valueAsNumber) ? undefined : field.valueAsNumber);

export function InputMinutesSeconds(props: InputMinutesSecondsProps): JSX.Element {
  const root = hostAttrs("InputMinutesSeconds", styles["host"], () => props.host);
  let minutes!: HTMLInputElement;
  let seconds!: HTMLInputElement;
  const read = (): number | null => {
    const [m, s] = [typed(minutes), typed(seconds)];
    return m === undefined && s === undefined ? null : (m ?? 0) * MINUTE + (s ?? 0);
  };
  routedEffect(
    () => props.value ?? null,
    (value) => {
      // The time that was just typed keeps the way it was typed. A fraction is rounded by the caller.
      const shown = read();
      if (value === shown || (value !== null && shown !== null && value === Math.round(shown))) return;
      minutes.value = value === null ? "" : String(Math.floor(value / MINUTE));
      seconds.value = value === null ? "" : String(value % MINUTE).padStart(2, "0");
    },
  );
  const report = (): void => props.onInputNumber?.({ value: read() });
  return (
    <span {...root}>
      <input data-shadow data-field="minutes" class={[styles["input"], styles["minutes"]]} type="number" form="" min="0" placeholder="MM" ref={minutes} onInput={report} />
      :
      <input data-shadow data-field="seconds" class={[styles["input"], styles["seconds"]]} type="number" form="" max="59" min="0" placeholder="SS" ref={seconds} onInput={report} />
    </span>
  );
}
