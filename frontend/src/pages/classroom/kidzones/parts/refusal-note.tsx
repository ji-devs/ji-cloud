// Why the page could not be loaded, with "Try again" where that may help
// (frontend/apps/crates/entry/classroom/src/kidzones/dom.rs:206-224).
// Consumers: class-list, class-page. Cases: ../kidzones.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { refresh } from "../actions";
import { refusalMessage, type Refusal } from "../api";
import styles from "../kidzones.module.css";
import type { KidZonesState } from "../state";

const STR_TRY_AGAIN = "Try again";

export function RefusalNote(props: { state: KidZonesState; refusal: Refusal }): JSX.Element {
  return (
    <div class={styles["empty"]}>
      <p>{refusalMessage(props.refusal)}</p>
      <Show when={props.refusal === "Failed"}>
        <button class={styles["button"]} type="button" ref={onCapture("click", () => refresh(props.state, false))}>
          {STR_TRY_AGAIN}
        </button>
      </Show>
    </div>
  );
}
