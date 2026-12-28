// One link of the admin sidebar, with a lock when the visitor's scopes do not allow its page
// (elements/src/entry/admin/sidebar/item.ts). Consumers: sidebar.tsx. Cases: router.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { hostAttrs, type HostProps } from "../../../ui/host";
import { ImgUi } from "../../../ui/img-ui/img-ui";
import styles from "./sidebar-item.module.css";

export interface AdminSidebarItemProps {
  label: string;
  locked: boolean;
  selected: boolean;
  host?: HostProps | undefined;
}

export function AdminSidebarItem(props: AdminSidebarItemProps): JSX.Element {
  const root = hostAttrs("AdminSidebarItem", styles["host"], () => props.host);
  return (
    <span {...root} data-locked={props.locked} data-selected={props.selected}>
      <section class={styles["item"]}>
        <p class={styles["label"]}>{props.label}</p>
        <Show when={props.locked}>
          <ImgUi path="entry/admin/sidebar/lock.svg" />
        </Show>
      </section>
    </span>
  );
}
