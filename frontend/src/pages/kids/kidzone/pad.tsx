// Boxes for the digits, the message under them, and the number pad. The keyboard's own number keys work too, and so does
// pasting (frontend/apps/crates/entry/kids/src/kidzone/dom.rs:234-305).
// Consumers: code-screen, password-screen, home-window. Cases: kidzone.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Repeat } from "solid-js";
import { onCapture, onWindowCapture } from "../../../lib/listen";
import { Icon } from "./icon";
import styles from "./styles.module.css";
import { backspace, clear, press } from "./actions";
import type { KidZone } from "./state";

const STR_CLEAR = "Clear";

const DIGITS = [..."1234567890"];

export interface PadProps {
  zone: KidZone;
  digits: number;
}

export function Pad(props: PadProps): JSX.Element {
  const { zone } = props;
  onWindowCapture("keydown", (event) => {
    // Cmd counts as Ctrl, as in dominator's ctrl_key() (dom.rs:257).
    if (event.ctrlKey || event.metaKey || event.altKey || zone.scanner.get() !== null) return;
    if (event.key === "Backspace") backspace(zone);
    else press(zone, event.key);
  });
  onWindowCapture("paste", (event) => {
    const digits = (event.clipboardData?.getData("text") ?? "").match(/[0-9]/g);
    if (digits === null) return;
    clear(zone);
    for (const digit of digits) press(zone, digit);
  });
  return (
    <>
      <div class={styles["boxes"]} role="status" aria-label={`${zone.typed.signal().length} of ${props.digits} numbers typed`}>
        <Repeat count={props.digits}>{(at) => <span>{zone.typed.signal().charAt(at)}</span>}</Repeat>
      </div>
      <p class={styles["error"]} role="alert">
        {zone.error.signal() ?? ""}
      </p>
      <div class={styles["pad"]}>
        <For each={DIGITS}>
          {(digit) => (
            <button type="button" disabled={zone.busy.signal()} ref={onCapture("click", () => press(zone, digit))}>
              {digit}
            </button>
          )}
        </For>
      </div>
      <button class={styles["clear"]} type="button" disabled={zone.typed.signal() === ""} ref={onCapture("click", () => clear(zone))}>
        <Icon name="fa-regular fa-xmark" />
        {STR_CLEAR}
      </button>
    </>
  );
}
