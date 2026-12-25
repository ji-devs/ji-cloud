// One action of the popups at the end of a play or of the time (elements/src/entry/asset/play/jig/done-action.ts).
// Consumers: done-dialog, time-up-dialog.
import type { JSX } from "@solidjs/web";
import { FaIcon } from "../../../../ui/fa-icon/fa-icon";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import actionStyles from "./action-styles.module.css";
import styles from "./jig-play-done-action.module.css";

export type DoneActionKind = "replay" | "exit" | "share" | "continue";

export const STR_LABEL_LOOKUP: Readonly<Record<DoneActionKind, string>> = {
  replay: "Replay",
  exit: "Exit",
  share: "Share",
  continue: "Continue",
};

const ICON: Readonly<Record<DoneActionKind, string>> = {
  replay: "fa-solid fa-rotate-left",
  exit: "fa-solid fa-arrow-right-from-bracket",
  share: "fa-solid fa-share-nodes",
  continue: "fa-solid fa-arrow-right",
};

export interface JigPlayDoneActionProps {
  /** Default "replay". */
  kind?: DoneActionKind | undefined;
  /** data-testid of the <button>. */
  testId?: string | undefined;
  host?: HostProps | undefined;
}

export function JigPlayDoneAction(props: JigPlayDoneActionProps): JSX.Element {
  const root = hostAttrs("JigPlayDoneAction", styles["host"], () => props.host);
  const kind = (): DoneActionKind => props.kind ?? "replay";
  return (
    <span {...root}>
      <button class={styles["button"]} data-testid={props.testId}>
        <div class={[actionStyles["action"], actionStyles["large"]]}>
          <FaIcon icon={ICON[kind()]} host={{ class: [actionStyles["icon"], styles["icon"]] }} />
        </div>
        <span class={styles["text"]}>{STR_LABEL_LOOKUP[kind()]}</span>
      </button>
    </span>
  );
}
