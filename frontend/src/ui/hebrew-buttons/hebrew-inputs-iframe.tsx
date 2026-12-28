// A site shown in a popup of the Hebrew row.
//
// Owns: elements/src/core/hebrew-buttons/iframe.ts.
// Consumers: ./hebrew-buttons.tsx.
// Cases: hebrew-buttons.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import styles from "./hebrew-inputs-iframe.module.css";

export interface HebrewInputsIframeProps {
  src: string;
  /** px */
  width: number;
  host?: HostProps | undefined;
}

export function HebrewInputsIframe(props: HebrewInputsIframeProps): JSX.Element {
  const root = hostAttrs("HebrewInputsIframe", undefined, () => props.host);
  return (
    <span {...root}>
      <iframe class={styles["iframe"]} src={props.src} style={{ width: `${props.width}px` }} />
    </span>
  );
}
