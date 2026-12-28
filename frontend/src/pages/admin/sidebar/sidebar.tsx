// The admin sidebar: every admin page, locked or not, and a cross that folds it away
// (frontend/apps/crates/entry/admin/src/sidebar, elements/src/entry/admin/sidebar/container.ts).
//
// Consumers: pages/admin/router. Cases: router.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { AdminRoute, UserProfile } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import { createMutable } from "../../../lib/mutable";
import { emitted, routedMemo } from "../../../lib/routed";
import { goToUrl, routeToString } from "../../../lib/routes";
import { hostAttrs } from "../../../ui/host";
import { ImgUi } from "../../../ui/img-ui/img-ui";
import { AdminSidebarItem } from "./sidebar-item";
import styles from "./sidebar.module.css";
import { sidebarItems, type SidebarItem } from "./state";

const STR_OPEN = ">>";

export interface AdminSidebarProps {
  route: AdminRoute;
  profile: UserProfile | null;
}

export function AdminSidebar(props: AdminSidebarProps): JSX.Element {
  const root = hostAttrs("AdminSidebar", undefined, () => undefined);
  const closed = createMutable(false);
  const items = routedMemo(() => sidebarItems(props.route, props.profile));
  const toggle = (): void => closed.set(!closed.get());
  const onClick = (item: SidebarItem): void => {
    if (!item.locked) goToUrl(routeToString({ Admin: item.route }));
  };
  return (
    <span {...root}>
      <Show
        when={closed.signal()}
        fallback={
          <section class={styles["open"]}>
            <ImgUi path="core/buttons/icon/x.svg" host={{ class: styles["closeButton"], onClick: toggle }} />
            <ImgUi path="entry/admin/sidebar/logo-ji-blue.svg" host={{ class: styles["logo"] }} />
            <For each={emitted(items)}>
              {(item) => <AdminSidebarItem label={item.label} locked={item.locked} selected={item.selected} host={{ ref: onCapture("click", () => onClick(item)) }} />}
            </For>
          </section>
        }
      >
        <section class={styles["closed"]}>
          <div class={styles["openButton"]} onClick={toggle}>
            {STR_OPEN}
          </div>
        </section>
      </Show>
    </span>
  );
}
