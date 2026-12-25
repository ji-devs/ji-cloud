// The board of Matching: the row of columns, the row of cards to drag under it, and the card that is dragged.
//
// Owns: elements/src/module/matching/_common/main/container.ts.
// Consumers: the player's game and the editor's settings preview.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import styles from "./matching-main.module.css";

export interface MatchingMainProps {
  readonly top?: JSX.Element;
  readonly bottom?: JSX.Element;
  readonly drag?: JSX.Element;
  readonly host?: HostProps;
}

export function MatchingMain(props: MatchingMainProps): JSX.Element {
  const root = hostAttrs("MatchingMain", styles["host"], () => props.host);
  return (
    <span {...root}>
      <section class={styles["container"]}>
        <section class={styles["top"]}>{props.top}</section>
        <section class={styles["bottom"]}>{props.bottom}</section>
        <div class={styles["drag"]}>{props.drag}</div>
      </section>
    </span>
  );
}
