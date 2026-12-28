// A column of the top row: a card, and under it the place for the card that matches.
//
// Owns: elements/src/module/matching/_common/main/column.ts.
// Consumers: the player's game and the editor's settings preview.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import styles from "./matching-column.module.css";

export interface MatchingColumnProps {
  readonly children?: JSX.Element;
  readonly host?: HostProps;
}

export function MatchingColumn(props: MatchingColumnProps): JSX.Element {
  const root = hostAttrs("MatchingColumn", styles["host"], () => props.host);
  return <span {...root}>{props.children}</span>;
}
