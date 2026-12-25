// A light blue panel (elements/src/core/cards/blue.ts). Consumers: the category lists of the admin image page. Cases:
// trees.test.tsx. The element's `label` was shown nowhere and is not a prop.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import styles from "./card-blue.module.css";

export interface CardBlueProps {
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function CardBlue(props: CardBlueProps): JSX.Element {
  const root = hostAttrs("CardBlue", undefined, () => props.host);
  return (
    <span {...root}>
      <div class={styles["card"]}>{props.children}</div>
      {/* Two hard spaces after the card take a line of their own (blue.ts:27). */}
      {"\u00a0\u00a0"}
    </span>
  );
}
