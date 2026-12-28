// A bare button around one Font Awesome icon (elements/src/core/buttons/fa-button.ts). Consumers: every bundle; the
// caller listens for the click on the host. Cases: those of its callers (gallery, player bar, module sidebars).
import type { JSX } from "@solidjs/web";
import { FaIcon } from "../fa-icon/fa-icon";
import { hostAttrs, type HostProps } from "../host";
import styles from "./fa-button.module.css";

export interface FaButtonProps {
  icon?: string | undefined;
  disabled?: boolean | undefined;
  /** Read out by screen readers. */
  label?: string | undefined;
  /** data-testid of the <button>. */
  testId?: string | undefined;
  host?: HostProps | undefined;
}

export function FaButton(props: FaButtonProps): JSX.Element {
  const root = hostAttrs("FaButton", styles["host"], () => props.host);
  return (
    <span {...root} data-disabled={props.disabled ?? false}>
      {/* The white space at the edges of the old template (elements/src/core/buttons/fa-button.ts:37-46). */}
      {" "}
      <button class={styles["button"]} form="" disabled={props.disabled ?? false} aria-label={props.label} data-testid={props.testId}>
        <FaIcon icon={props.icon ?? ""} />
      </button>
      {" "}
    </span>
  );
}
