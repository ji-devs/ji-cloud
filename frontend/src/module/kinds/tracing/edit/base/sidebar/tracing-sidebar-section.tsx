// A group in the editor's sidebar, with or without a heading.
//
// Owns: tracing-sidebar-section of elements/src/module/tracing/edit/controls.ts. Consumers: content.tsx. Cases: sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs } from "../../../../../../ui/host";
import styles from "./tracing-sidebar-section.module.css";

export interface TracingSidebarSectionProps {
  readonly heading?: string | undefined;
  readonly children?: JSX.Element;
}

export function TracingSidebarSection(props: TracingSidebarSectionProps): JSX.Element {
  const root = hostAttrs("TracingSidebarSection", styles["host"], () => undefined);
  return (
    <span {...root}>
      <div class={styles["heading"]}>{props.heading}</div>
      {props.children}
    </span>
  );
}
