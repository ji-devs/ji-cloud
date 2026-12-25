// The tip of the first play.
//
// Owns: wp-tip in elements/src/module/word-puzzles/play/layout.ts. Consumers: ./game.tsx. Cases: ../base.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import styles from "./wp-tip.module.css";

export interface WpTipProps {
  readonly children?: JSX.Element;
  readonly host?: HostProps;
}

export function WpTip(props: WpTipProps): JSX.Element {
  const root = hostAttrs("WpTip", styles["host"], () => props.host);
  return <span {...root}>{props.children}</span>;
}
