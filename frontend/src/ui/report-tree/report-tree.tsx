// One row of a tree that is always open (elements/src/core/reports/tree.ts). Consumers: the category lists of the admin
// image page. Cases: trees.test.tsx. The element's `hasChildren` changed nothing and is not a prop.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { hostAttrs, type HostProps } from "../host";
import styles from "./report-tree.module.css";

export interface ReportTreeProps {
  /** A row below another one: a line to its parent. */
  isChild?: boolean | undefined;
  /** The row itself. */
  content?: JSX.Element;
  /** The rows below. */
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function ReportTree(props: ReportTreeProps): JSX.Element {
  const root = hostAttrs("ReportTree", undefined, () => props.host);
  const isChild = (): boolean => props.isChild === true;
  return (
    <span {...root}>
      <div>
        <div class={styles["contentLine"]}>
          <Show when={isChild()}>
            <div class={styles["marker"]} />
          </Show>
          <div class={[styles["contentLine"], { [styles["markerOffset"] ?? ""]: isChild() }]}>{props.content}</div>
        </div>
        <div class={isChild() ? styles["indentChild"] : styles["indentRoot"]}>{props.children}</div>
      </div>
    </span>
  );
}
