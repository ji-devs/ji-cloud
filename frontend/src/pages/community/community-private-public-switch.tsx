// Two buttons that say who sees a field of the profile (elements/src/entry/community/private-public-switch.ts).
// Consumers: the popups of the member page. Cases: member-details/member-details.test.tsx.
import type { JSX } from "@solidjs/web";
import { elementProperty } from "../../ui/element-property";
import { FaIcon } from "../../ui/fa-icon/fa-icon";
import { hostAttrs, type HostProps } from "../../ui/host";
import styles from "./community-private-public-switch.module.css";

const STR_PRIVATE = "Private";
const STR_PUBLIC = "Public";

export interface CommunityPrivatePublicSwitchProps {
  isPublic?: boolean | undefined;
  /** A button was clicked, also the one already chosen. */
  onToggle?: ((detail: { value: boolean }) => void) | undefined;
  host?: HostProps | undefined;
}

export function CommunityPrivatePublicSwitch(props: CommunityPrivatePublicSwitchProps): JSX.Element {
  const root = hostAttrs("CommunityPrivatePublicSwitch", styles["host"], () => props.host);
  const isPublic = elementProperty(() => props.isPublic ?? false);
  const change = (value: boolean): void => {
    isPublic.setNeq(value);
    props.onToggle?.({ value });
  };
  return (
    <span {...root} data-is-public={isPublic.signal()}>
      <button class={[styles["button"], styles["private"]]} form="" onClick={() => change(false)}>
        <FaIcon icon="fa-light fa-eye-slash" />
        {STR_PRIVATE}
      </button>
      <button class={[styles["button"], styles["public"]]} form="" onClick={() => change(true)}>
        <FaIcon icon="fa-light fa-eye" />
        {STR_PUBLIC}
      </button>
    </span>
  );
}
