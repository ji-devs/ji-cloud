// The frame of the one-column word list: the label, the "clear", "upload" and Hebrew-button places, the scrolling list and
// the "done" button.
//
// Owns: elements/src/module/_common/edit/widgets/lists/single/single-list.ts. The last child of the default slot is
// marked by the caller with data-last-child (the element read :last-child of its light tree).
// Consumers: ui/lists/single.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import styles from "./sidebar-widget-single-list.module.css";

const STR_ADD_WORDS = "Add words here";

export interface SidebarWidgetSingleListProps {
  host?: HostProps;
  /** The inputs. */
  children?: JSX.Element;
  clear?: JSX.Element;
  upload?: JSX.Element;
  hebrewButtons?: JSX.Element;
  doneBtn?: JSX.Element;
}

export function SidebarWidgetSingleList(props: SidebarWidgetSingleListProps): JSX.Element {
  const root = hostAttrs("SidebarWidgetSingleList", undefined, () => props.host);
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
        <div class={styles["list"]}>{props.children}</div>
        <div class={styles["doneBtn"]}>{props.doneBtn}</div>
      </div>
    </span>
  );
}
