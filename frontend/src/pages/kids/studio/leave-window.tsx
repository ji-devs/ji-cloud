// Leaving with changes that aren't saved (frontend/apps/crates/entry/kids/src/kidzone/studio/dom.rs:261-286).
//
// Consumer: studio.tsx. Cases: studio.test.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../../lib/listen";
import { routedOnCleanup, routedOnSettled } from "../../../lib/routed";
import { Said } from "../kidzone/said";
import styles from "../kidzone/styles.module.css";
import { ActionButton } from "./action-button";
import { saveAndLeave } from "./actions";
import type { Studio } from "./state";

const STR_TITLE = "Save your JIG?";
const STR_SPOKEN = "Save your JIG? Tap Save, or Don’t save, or Keep working on it.";
const STR_SAVE = "Save";
const STR_DONT_SAVE = "Don’t save";
const STR_KEEP = "Keep working on it";

export function LeaveWindow(props: { studio: Studio }): JSX.Element {
  const { studio } = props;
  let dialog: HTMLDialogElement | undefined;
  const close = (): void => studio.window.set(null);
  routedOnSettled(() => dialog?.showModal());
  // Closing it, not only removing it, puts the focus back where it was.
  routedOnCleanup(() => dialog?.close());
  return (
    <dialog class={styles["window"]} aria-labelledby="window-title" ref={[(element) => (dialog = element), onCapture("cancel", close)]}>
      <Said words={() => STR_SPOKEN}>
        <h2 id="window-title">{STR_TITLE}</h2>
      </Said>
      <div class={styles["actions"]}>
        <ActionButton studio={studio} label={STR_SAVE} main onClick={() => saveAndLeave(studio)} />
        <ActionButton studio={studio} label={STR_DONT_SAVE} onClick={() => studio.exits.resume()} />
      </div>
      <button class={styles["textButton"]} type="button" ref={onCapture("click", close)}>
        {STR_KEEP}
      </button>
    </dialog>
  );
}
