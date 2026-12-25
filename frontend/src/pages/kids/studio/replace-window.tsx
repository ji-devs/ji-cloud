// Taking another activity, which throws away what was made in the last one.
//
// Consumer: studio.tsx. Cases: studio.test.tsx.
import type { JSX } from "@solidjs/web";
import type { ModuleKind } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import { routedOnCleanup, routedOnSettled } from "../../../lib/routed";
import { Said } from "../kidzone/said";
import styles from "../kidzone/styles.module.css";
import { ActionButton } from "./action-button";
import { displayName, replaceActivity } from "./actions";
import type { Studio } from "./state";

const STR_TITLE = "Start again?";
const STR_START = "Start again";
const STR_KEEP = "Keep what I made";

export interface ReplaceWindowProps {
  /** Both read once. */
  studio: Studio;
  kind: ModuleKind;
}

export function ReplaceWindow(props: ReplaceWindowProps): JSX.Element {
  const { studio, kind } = props;
  const old = studio.kind.get();
  const text = `If you make a ${displayName(kind)} JIG, what you made for ${old === null ? "this one" : displayName(old)} is gone.`;
  let dialog: HTMLDialogElement | undefined;
  const close = (): void => studio.window.set(null);
  routedOnSettled(() => dialog?.showModal());
  // Closing it, not only removing it, puts the focus back where it was.
  routedOnCleanup(() => dialog?.close());
  return (
    <dialog class={styles["window"]} aria-labelledby="window-title" ref={[(element) => (dialog = element), onCapture("cancel", close)]}>
      <Said words={() => `${STR_TITLE} ${text}`}>
        <h2 id="window-title">{STR_TITLE}</h2>
      </Said>
      <p>{text}</p>
      <div class={styles["actions"]}>
        <ActionButton studio={studio} label={STR_KEEP} main onClick={close} />
        <ActionButton studio={studio} label={STR_START} onClick={() => replaceActivity(studio, kind)} />
      </div>
    </dialog>
  );
}
