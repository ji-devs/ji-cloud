// A time in seconds, typed as minutes and seconds (elements/src/core/inputs/primitives/minutes-seconds.ts).
// Consumers: the start and end of a YouTube clip (module/groups/design/edit/embed).
// Cases: input-minutes-seconds.test.tsx.
//
// Legacy behavior:
// - minutes-seconds.ts:51-71,117-131 (PB-Q-_shared-chrome-60): it logs every update and input, and the fields only take
//   the caller's value until the user has typed in them.
// - minutes-seconds.ts:80-105 (PB-Q-embed-27): clearing one field makes the caller's value empty, which also forgets the other field's
//   number. A number that was typed still shows, but no time is reported until both are typed again.
import type { JSX } from "@solidjs/web";
import { createMutable } from "../../lib/mutable";
import { routedEffect } from "../../lib/routed";
import { hostAttrs, type HostProps } from "../host";
import styles from "./input-minutes-seconds.module.css";

const MINUTE = 60;

export interface InputMinutesSecondsProps {
  /** Seconds; null shows empty fields. */
  value?: number | null | undefined;
  /** At each input: the time, or null while a field is empty. Not limited: 75 seconds count, and a fraction too. */
  onInputNumber?: ((detail: { value: number | null }) => void) | undefined;
  host?: HostProps | undefined;
}

type InputEventOf = { readonly currentTarget: HTMLInputElement };

export function InputMinutesSeconds(props: InputMinutesSecondsProps): JSX.Element {
  const root = hostAttrs("InputMinutesSeconds", styles["host"], () => props.host);
  const minutes = createMutable<number | undefined>(undefined);
  const seconds = createMutable<number | undefined>(undefined);
  routedEffect(
    () => props.value,
    (value, prev) => {
      // The same value again keeps what was typed so far, also half a time.
      if (value === undefined || value === prev) return;
      console.log("updated");
      seconds.setNeq(value === null ? undefined : value % MINUTE);
      minutes.setNeq(value === null ? undefined : Math.floor(value / MINUTE));
    },
  );
  const report = (): void => {
    const [m, s] = [minutes.get(), seconds.get()];
    console.log(m, s);
    if (m === undefined || s === undefined) {
      props.onInputNumber?.({ value: null });
      return;
    }
    console.log(true);
    props.onInputNumber?.({ value: m * MINUTE + s });
  };
  const readNumber = ({ currentTarget: { valueAsNumber } }: InputEventOf): number | undefined => (Number.isNaN(valueAsNumber) ? undefined : valueAsNumber);
  const onMinutes = (event: InputEventOf): void => {
    console.log(event.currentTarget.valueAsNumber);
    minutes.setNeq(readNumber(event));
    console.log(minutes.get());
    report();
  };
  const onSeconds = (event: InputEventOf): void => {
    seconds.setNeq(readNumber(event));
    report();
  };
  return (
    <span {...root}>
      <input data-shadow data-field="minutes" class={[styles["input"], styles["minutes"]]} type="number" form="" min="0" placeholder="MM" defaultValue={String(minutes.signal() ?? "")} onInput={onMinutes} />
      :
      <input
        data-shadow
        data-field="seconds"
        class={[styles["input"], styles["seconds"]]}
        type="number"
        form=""
        max="59"
        min="0"
        placeholder="SS"
        defaultValue={seconds.signal()?.toString().padStart(2, "0") ?? ""}
        onInput={onSeconds}
      />
    </span>
  );
}
