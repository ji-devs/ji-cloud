// A popup's content with a round close button on its corner.
//
// Owns: elements/src/core/hebrew-buttons/closable-popup.ts.
// Consumers: ./hebrew-buttons.tsx.
// Cases: hebrew-buttons.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import styles from "./hebrew-inputs-closable-popup.module.css";

export interface HebrewInputsClosablePopupProps {
  children?: JSX.Element;
  onClose: () => void;
  host?: HostProps | undefined;
}

export function HebrewInputsClosablePopup(props: HebrewInputsClosablePopupProps): JSX.Element {
  const root = hostAttrs("HebrewInputsClosablePopup", styles["host"], () => props.host);
  return (
    <span {...root} data-testid="hebrew.popup">
      <button type="button" class={styles["close"]} onClick={() => props.onClose()}>
        &times;
      </button>
      {props.children}
    </span>
  );
}
