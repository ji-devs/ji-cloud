// The bar with the shapes a drawing can become (elements/src/module/_common/edit/widgets/trace/edit-reshape-menu.ts).
// Consumers: edit/draw/menu/menu.tsx. Cases: edit.test.tsx.
import type { JSX } from "@solidjs/web";
import { noSelection } from "../../../../../../lib/no-selection";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import styles from "./trace-edit-reshape-menu.module.css";

export interface TraceEditReshapeMenuProps {
  /** The bar holds one button that fills it. */
  noGap?: boolean | undefined;
  /** Over the top left corner; its root carries data-slot="close". */
  close?: JSX.Element;
  /** The TraceEditReshapeMenuBtn elements. */
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function TraceEditReshapeMenu(props: TraceEditReshapeMenuProps): JSX.Element {
  const root = hostAttrs("TraceEditReshapeMenu", styles["host"], () => props.host);
  return (
    <span {...root} ref={noSelection} data-nogap={props.noGap === true ? "" : undefined}>
      {props.close}
      <section class={styles["section"]}>{props.children}</section>
    </span>
  );
}
