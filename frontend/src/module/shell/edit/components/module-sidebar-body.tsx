// The scrolling content of a sidebar step, with an optional line of actions under it.
//
// Owns: elements/src/module/_common/edit/sidebar-body.ts. Consumers: the sidebars of the groups and kinds.
// Cases: components.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import styles from "./module-sidebar-body.module.css";

export interface ModuleSidebarBodyProps {
  readonly dark?: boolean | undefined;
  /** The slot "action": the root carries data-slot="action". */
  readonly action?: JSX.Element;
  readonly children?: JSX.Element;
  readonly host?: HostProps | undefined;
}

export function ModuleSidebarBody(props: ModuleSidebarBodyProps): JSX.Element {
  const root = hostAttrs("ModuleSidebarBody", styles["host"], () => props.host);
  return (
    <span
      {...root}
      data-testid="moduleEditor.sidebarBody"
      data-dark={props.dark === true ? "" : undefined}
    >
      <section class={styles["section"]}>{props.children}</section>
      {props.action}
    </span>
  );
}
