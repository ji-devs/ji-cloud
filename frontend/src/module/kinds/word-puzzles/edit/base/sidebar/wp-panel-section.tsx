// The part of a selected row that edits the sound or picture of its word.
//
// Owns: wp-panel-section in elements/src/module/word-puzzles/edit/sidebar.ts. Consumers: ./content.tsx.
// Cases: ./sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { routedOnSettled } from "../../../../../../lib/routed";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import { scrollInList } from "../../../common/scroll";
import { Icon } from "../../../components/icon";
import styles from "./wp-panel-section.module.css";

const STR_CLOSE = "Close";

export interface WpPanelSectionProps {
  readonly heading: string;
  readonly children: JSX.Element;
  readonly onClose: () => void;
  readonly host?: HostProps;
}

export function WpPanelSection(props: WpPanelSectionProps): JSX.Element {
  const root = hostAttrs("WpPanelSection", styles["host"], () => props.host);
  let header: HTMLElement | undefined;
  // The row goes to the top of the list, as far as it can, so that the panel under it is in sight. Pictures load later.
  routedOnSettled(() => {
    const row = header?.closest("li") ?? undefined;
    if (row !== undefined) scrollInList(row, "start");
  });
  return (
    <span {...root}>
      <span ref={(element) => { header = element; }} class={styles["header"]}>
        <span class={styles["heading"]}>{props.heading}</span>
        <button
          type="button"
          form=""
          class={styles["close"]}
          aria-label={STR_CLOSE}
          onClick={(event) => {
            // The row would take it for a click on the word.
            event.stopPropagation();
            props.onClose();
          }}
        >
          <Icon name="close" size={14} />
        </button>
      </span>
      {props.children}
    </span>
  );
}
