// The arrows and the page box below a list: elements/src/entry/community/pagination.ts with the controls the three lists
// put in it (members_list/dom.rs:59-123 and the same in circle_list and courses_list).
//
// Consumers: members-list, circles-list, courses-list. Cases: lists.test.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../../lib/listen";
import { routedEffect } from "../../../lib/routed";
import { FaButton } from "../../../ui/fa-button/fa-button";
import { hostAttrs, type HostProps } from "../../../ui/host";
import styles from "./community-pagination.module.css";
import type { PagedList } from "./paged-list";

const STR_PAGES = "Pages";

const U32_MAX = 4294967295;

/** `str::parse::<u32>()`. */
export function parsePage(text: string): number | undefined {
  if (!/^\+?[0-9]+$/.test(text)) return undefined;
  const page = Number(text);
  return page <= U32_MAX ? page : undefined;
}

export interface CommunityPaginationProps {
  /** Read once. */
  list: PagedList<unknown>;
  host?: HostProps | undefined;
}

// Legacy behavior: "/ 0 Pages" until the first answer (members_list/state.rs:22-23, PB-Q-community-17).
export function CommunityPagination(props: CommunityPaginationProps): JSX.Element {
  const root = hostAttrs("CommunityPagination", styles["host"], () => props.host);
  const { activePage, totalPages, load } = props.list;
  let box: HTMLInputElement | undefined;
  // Written with each new page only. Legacy behavior: a rejected text stays in the box (members_list/dom.rs:95-103,
  // PB-Q-community-16).
  routedEffect(
    () => ({ page: activePage.signal() }),
    ({ page }) => {
      if (box !== undefined) box.value = String(page);
    },
  );
  const goToPage = (page: number): void => {
    activePage.set(page);
    load();
  };
  const back = (): void => {
    const page = activePage.get();
    if (page > 1) goToPage(page - 1);
  };
  const attach = (element: HTMLInputElement): void => {
    box = element;
    onCapture("input", () => {
      const page = parsePage(element.value);
      if (page !== undefined && page <= totalPages.get()) goToPage(page);
    })(element);
  };
  return (
    <span {...root}>
      <FaButton icon="fa-solid fa-angle-left" disabled={activePage.signal() <= 1} host={{ "data-slot": "back", ref: onCapture("click", back) }} />
      <div>
        <input ref={attach} class={styles["box"]} data-slot="active-page" type="number" min={1} max={totalPages.signal()} />
        {" / "}
        {totalPages.signal()} {STR_PAGES}
      </div>
      {/* Legacy behavior: only `disabled` stops a click past the last page (members_list/dom.rs:115-120, PB-Q-community-18). */}
      <FaButton
        icon="fa-solid fa-angle-right"
        disabled={activePage.signal() >= totalPages.signal()}
        host={{ "data-slot": "forward", ref: onCapture("click", () => goToPage(activePage.get() + 1)) }}
      />
    </span>
  );
}
