// The buttons to the previous and the next module (elements/src/entry/asset/play/jig/move-button.ts).
// Consumers: jig-player.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import { ImgUi } from "../../../../ui/img-ui/img-ui";
import actionStyles from "./action-styles.module.css";
import styles from "./jig-play-move-button.module.css";

export interface JigPlayMoveButtonProps {
  /** Default "back". */
  kind?: "back" | "forward" | undefined;
  /** data-testid of the <button>. */
  testId?: string | undefined;
  host?: HostProps | undefined;
}

export function JigPlayMoveButton(props: JigPlayMoveButtonProps): JSX.Element {
  const root = hostAttrs("JigPlayMoveButton", styles["host"], () => props.host);
  const kind = (): "back" | "forward" => props.kind ?? "back";
  return (
    <span {...root} data-kind={kind()}>
      <button class={[actionStyles["action"], kind() === "back" ? actionStyles["small"] : [actionStyles["large"], actionStyles["forward"]]]} data-testid={props.testId}>
        <ImgUi path="entry/jig/play/arrow-right.svg" host={{ class: [actionStyles["image"], styles["image"]] }} />
      </button>
    </span>
  );
}
