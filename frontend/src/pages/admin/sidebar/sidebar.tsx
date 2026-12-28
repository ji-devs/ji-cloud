// The admin sidebar: every admin page, locked or not, and a cross that folds it away. On a small screen, where it would take
// the page's room, it starts folded, and folds again once a page is chosen
// (frontend/apps/crates/entry/admin/src/sidebar, elements/src/entry/admin/sidebar/container.ts).
//
// Consumers: pages/admin/router. Cases: router.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { AdminRoute, UserProfile } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import { createMutable } from "../../../lib/mutable";
import { emitted, routedEffect, routedMemo } from "../../../lib/routed";
import { goToUrl, routeToString } from "../../../lib/routes";
import { hostAttrs } from "../../../ui/host";
import { ImgUi } from "../../../ui/img-ui/img-ui";
import { AdminSidebarItem } from "./sidebar-item";
import styles from "./sidebar.module.css";
import { sidebarItems, type SidebarItem } from "./state";

const STR_OPEN = ">>";
const STR_OPEN_LABEL = "Open the menu";
const STR_CLOSE_LABEL = "Close the menu";

const isSmallScreen = (): boolean => window.matchMedia("(max-width: 1023px)").matches;

export interface AdminSidebarProps {
  route: AdminRoute;
  profile: UserProfile | null;
}

export function AdminSidebar(props: AdminSidebarProps): JSX.Element {
  const root = hostAttrs("AdminSidebar", undefined, () => undefined);
  const closed = createMutable(isSmallScreen());
  const items = routedMemo(() => sidebarItems(props.route, props.profile));
  let isFromTop = false;
  const toggle = (): void => closed.set(!closed.get());
  const onClick = (item: SidebarItem): void => {
    if (item.locked) return;
    isFromTop = isSmallScreen();
    if (isFromTop) closed.set(true);
    goToUrl(routeToString({ Admin: item.route }));
  };
  // Only once the page is there: unsaved changes can hold it back. The item was often far down the menu
  routedEffect(
    () => props.route,
    () => {
      if (isFromTop) window.scrollTo(0, 0);
      isFromTop = false;
    },
  );
  return (
    <span {...root}>
      <Show
        when={closed.signal()}
        fallback={
          <section class={styles["open"]}>
            <button type="button" class={styles["closeButton"]} aria-label={STR_CLOSE_LABEL} ref={onCapture("click", toggle)}>
              <ImgUi path="core/buttons/icon/x.svg" />
            </button>
            <ImgUi path="entry/admin/sidebar/logo-ji-blue.svg" host={{ class: styles["logo"] }} />
            <For each={emitted(items)}>
              {(item) => <AdminSidebarItem label={item.label} locked={item.locked} selected={item.selected} host={{ ref: onCapture("click", () => onClick(item)) }} />}
            </For>
          </section>
        }
      >
        <section class={styles["closed"]}>
          <button type="button" class={styles["openButton"]} aria-label={STR_OPEN_LABEL} ref={onCapture("click", toggle)}>
            {STR_OPEN}
          </button>
        </section>
      </Show>
    </span>
  );
}
