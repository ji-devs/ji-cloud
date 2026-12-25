// The frame of the two-column word list: the label, the "clear", "upload" and Hebrew-button places, the two columns and the
// "done" button.
//
// Owns: elements/src/module/_common/edit/widgets/lists/dual/dual-list.ts. It has no default slot, so its children
// are not rendered.
// Consumers: ui/lists/dual.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import styles from "./sidebar-widget-dual-list.module.css";

const STR_ADD_WORDS = "Add words here";

export interface SidebarWidgetDualListProps {
  host?: HostProps;
  clear?: JSX.Element;
  upload?: JSX.Element;
  hebrewButtons?: JSX.Element;
  left?: JSX.Element;
  right?: JSX.Element;
  doneBtn?: JSX.Element;
  error?: JSX.Element;
}

export function SidebarWidgetDualList(props: SidebarWidgetDualListProps): JSX.Element {
  const root = hostAttrs("SidebarWidgetDualList", undefined, () => props.host);
  return (
    <span {...root}>
      <div class={styles["header"]}>
        <header class={styles["headerRow"]}>
          <div>{STR_ADD_WORDS}</div>
          <div>{props.clear}</div>
        </header>
        {props.upload}
        <div class={styles["inputButtons"]}>{props.hebrewButtons}</div>
      </div>
      <div>
        <div class={styles["lists"]}>
          {props.left}
          {props.right}
        </div>
        <div class={styles["doneBtn"]}>{props.doneBtn}</div>
        {props.error}
      </div>
    </span>
  );
}
