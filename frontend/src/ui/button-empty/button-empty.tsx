// A button with no look of its own around any content (elements/src/core/buttons/empty.ts). Consumers: header
// controller, popups. Cases: those of its callers.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import styles from "./button-empty.module.css";

export interface ButtonEmptyProps {
  /** data-testid of the <button>. */
  testId?: string | undefined;
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function ButtonEmpty(props: ButtonEmptyProps): JSX.Element {
  const root = hostAttrs("ButtonEmpty", styles["host"], () => props.host);
  return (
    <span {...root}>
      {/* The white space at the edges of the old template (elements/src/core/buttons/empty.ts:18-24). */}
      {" "}
      <button class={styles["button"]} form="" data-testid={props.testId}>
        {props.children}
      </button>
      {" "}
    </span>
  );
}
