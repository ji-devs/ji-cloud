// The part under a list that edits the sound or picture of the selected word.
//
// Owns: wp-panel-section in elements/src/module/word-puzzles/edit/sidebar.ts. Consumers: ./content.tsx.
// Cases: ./sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import styles from "./wp-panel-section.module.css";

export interface WpPanelSectionProps {
  readonly heading: string;
  readonly children: JSX.Element;
  readonly host?: HostProps;
}

export function WpPanelSection(props: WpPanelSectionProps): JSX.Element {
  const root = hostAttrs("WpPanelSection", styles["host"], () => props.host);
  return (
    <span {...root}>
      <span class={styles["heading"]}>{props.heading}</span>
      {props.children}
    </span>
  );
}
