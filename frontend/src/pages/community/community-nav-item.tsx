// A round picture or icon over a label, as a link (elements/src/entry/community/nav-item.ts). Consumers: community-nav.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../ui/host";
import styles from "./community-nav-item.module.css";

export interface CommunityNavItemProps {
  active?: boolean | undefined;
  href?: string | undefined;
  label?: string | undefined;
  /** The picture: a ProfileImage or a FaIcon. */
  children?: JSX.Element;
  /** Of the link itself. */
  linkRef?: ((element: HTMLElement) => void) | undefined;
  host?: HostProps | undefined;
}

export function CommunityNavItem(props: CommunityNavItemProps): JSX.Element {
  const root = hostAttrs("CommunityNavItem", undefined, () => props.host);
  return (
    <span {...root} data-active={props.active ?? false}>
      <a class={styles["link"]} href={props.href ?? ""} ref={(element) => props.linkRef?.(element)}>
        {props.children}
        <span class={styles["label"]}>{props.label}</span>
      </a>
    </span>
  );
}
