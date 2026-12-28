// The sidebar of an edit step: the step bar over the kind's content.
//
// Owns: elements/src/module/_common/edit/sidebar.ts. Consumers: regular.tsx. Cases: entry.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../ui/host";
import styles from "./module-sidebar.module.css";

export interface ModuleSidebarProps {
  readonly nav?: JSX.Element;
  readonly content?: JSX.Element;
  readonly host?: HostProps | undefined;
}

export function ModuleSidebar(props: ModuleSidebarProps): JSX.Element {
  const root = hostAttrs("ModuleSidebar", styles["host"], () => props.host);
  return (
    <span {...root}>
      <div class={styles["nav"]}>{props.nav}</div>
      <article data-shadow class={styles["content"]}>{props.content}</article>
    </span>
  );
}
