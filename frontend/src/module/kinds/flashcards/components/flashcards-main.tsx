// The layout of a Flashcards stage: one or two cards side by side, and the next button under them.
//
// Owns: elements/src/module/flashcards/_common/main/container.ts.
// Consumers: kinds/flashcards/play/base/game, kinds/flashcards/edit/settings/main.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import styles from "./flashcards-main.module.css";

export interface FlashcardsMainProps {
  /** The cards. */
  readonly children?: JSX.Element;
  readonly next?: JSX.Element;
  readonly host?: HostProps;
}

export function FlashcardsMain(props: FlashcardsMainProps): JSX.Element {
  const root = hostAttrs("FlashcardsMain", styles["host"], () => props.host);
  return (
    <span {...root}>
      <div class={styles["container"]}>
        <section class={styles["section"]}>{props.children}</section>
        <div class={styles["next"]}>{props.next}</div>
      </div>
    </span>
  );
}
