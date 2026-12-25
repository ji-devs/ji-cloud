// The frame of the content and settings sidebars: a fixed top, a body that scrolls, a fixed bottom.
//
// Owns: wp-sidebar-layout in elements/src/module/word-puzzles/edit/sidebar.ts. Consumers: ./content.tsx, ./settings.tsx.
// Cases: ./sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import styles from "./wp-sidebar-layout.module.css";

export interface WpSidebarLayoutProps {
  readonly top?: JSX.Element;
  readonly children: JSX.Element;
  readonly bottom?: JSX.Element;
  /** Whether there is a bottom now. */
  readonly hasBottom: boolean;
  readonly host?: HostProps;
}

export function WpSidebarLayout(props: WpSidebarLayoutProps): JSX.Element {
  const root = hostAttrs("WpSidebarLayout", styles["host"], () => props.host);
  return (
    <span {...root}>
      <div class={styles["top"]}>{props.top}</div>
      <div class={styles["body"]} data-shadow>
        {props.children}
      </div>
      <div class={[styles["bottom"], { [styles["has"] ?? ""]: props.hasBottom }]}>{props.bottom}</div>
    </span>
  );
}
