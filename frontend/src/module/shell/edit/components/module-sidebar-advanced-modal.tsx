// The card a sidebar shows its advanced options in, with a title and a close button over its corner.
//
// Owns: elements/src/module/_common/edit/widgets/advanced-modal.ts. Consumers: the sidebars of the groups and kinds.
// Cases: components.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import styles from "./module-sidebar-advanced-modal.module.css";

export interface ModuleSidebarAdvancedModalProps {
  /** The content is a bar of tabs, which has its own spacing and scrolling. */
  readonly tabbed?: boolean | undefined;
  readonly header?: string | undefined;
  /** The slot "close": the root carries data-slot="close". */
  readonly close?: JSX.Element;
  readonly children?: JSX.Element;
  readonly host?: HostProps | undefined;
}

export function ModuleSidebarAdvancedModal(props: ModuleSidebarAdvancedModalProps): JSX.Element {
  const root = hostAttrs("ModuleSidebarAdvancedModal", styles["host"], () => props.host);
  return (
    <span
      {...root}
      data-tabbed={props.tabbed === true ? "" : undefined}
    >
      <div data-shadow class={styles["main"]}>
        <h2 class={styles["header"]}>{props.header ?? ""}</h2>
        {props.children}
      </div>
      {props.close}
    </span>
  );
}
