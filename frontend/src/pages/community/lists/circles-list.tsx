// All circles, page by page, and the button that starts one (frontend/apps/crates/entry/community/src/circle_list).
//
// Consumers: router. Cases: lists.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { Circle } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import { createMutable } from "../../../lib/mutable";
import { canCreateCircle } from "../../../lib/paywall";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { ModalDialog } from "../../../ui/modal-dialog/modal-dialog";
import { dialogLimit } from "../../../ui/paywall-dialog/paywall-dialog";
import { CircleCard } from "../cards/circle-card";
import { orFail } from "../request-failed";
import { PerEmission } from "../per-emission";
import styles from "./circles-list.module.css";
import { CommunityCreateCircle } from "./community-create-circle";
import { CommunityPagination } from "./community-pagination";
import { createPagedList } from "./paged-list";

const STR_CIRCLES = "Circles";
const STR_START_CIRCLE = "Start a circle";
// Legacy behavior: the first and the last line are empty paragraphs (circle_list/dom.rs:40-43, PB-Q-community-22).
const STR_PAYWALL = `
                            Looking to create a circle?
                            Upgrade now for UNLIMITED community features.
                        `;

export function CirclesList(): JSX.Element {
  // "new" while the popup is open.
  const creating = createMutable<"new" | null>(null);
  // Legacy behavior: the earlier page stays while another one loads (circle_list/actions.rs:13-16, PB-Q-community-19), and
  // the order is the server's own (actions.rs:17-21, PB-Q-community-21).
  const list = createPagedList<Circle>({
    clearsWhileLoading: false,
    browse: async (paging, run, client) => {
      const { circles, totalCircleCount } = orFail(await run(client.withAuth("circle.Browse", {}, paging)));
      return { items: circles, total: totalCircleCount };
    },
  });
  list.load();
  const startCircle = (): void => {
    if (!canCreateCircle()) {
      dialogLimit(STR_PAYWALL);
      return;
    }
    creating.set("new");
  };
  // Legacy behavior: the numbers do not follow, and the page may show one card more (circle_list/create_circle/actions.rs:24-30,
  // PB-Q-community-25).
  const onCreate = (circle: Circle | undefined): void => {
    if (circle === undefined) list.load();
    else list.items.update((circles) => (circles === null ? null : [circle, ...circles]));
    creating.set(null);
  };
  return (
    <div data-component="CirclesList" class={styles["host"]}>
      <div class={styles["header"]}>
        <div class={styles["leftSide"]}>
          <h1 class={styles["title"]}>{STR_CIRCLES}</h1>
          <span class={styles["count"]}>{list.totalCount.signal() ?? ""}</span>
        </div>
        <ButtonRect color="blue" host={{ ref: onCapture("click", startCircle) }}>
          {STR_START_CIRCLE}
        </ButtonRect>
      </div>
      <Show when={list.items.signal()} keyed fallback={<progress />}>
        {(circles) => <For each={circles}>{(circle) => <CircleCard circle={circle} />}</For>}
      </Show>
      <CommunityPagination list={list} host={{ class: styles["pagination"] }} />
      <PerEmission of={creating}>
        {() => (
          <ModalDialog focusesField onCancel={() => creating.set(null)}>
            <CommunityCreateCircle onCreate={onCreate} onClose={() => creating.set(null)} />
          </ModalDialog>
        )}
      </PerEmission>
    </div>
  );
}
