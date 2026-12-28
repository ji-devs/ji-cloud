// The arrows and the page box below a list: elements/src/entry/community/pagination.ts with the controls the three lists
// put in it (members_list/dom.rs:59-123 and the same in circle_list and courses_list).
//
// Consumers: members-list, circles-list, courses-list. Cases: lists.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture } from "../../../lib/listen";
import { routedEffect } from "../../../lib/routed";
import { FaButton } from "../../../ui/fa-button/fa-button";
import { hostAttrs, type HostProps } from "../../../ui/host";
import styles from "./community-pagination.module.css";
import type { PagedList } from "./paged-list";

const STR_PAGES = "Pages";
const STR_PAGE = "Page";
const STR_PREVIOUS = "Previous page";
const STR_NEXT = "Next page";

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

/** Nothing until the number of pages is known, and for an empty list. */
export function CommunityPagination(props: CommunityPaginationProps): JSX.Element {
  const root = hostAttrs("CommunityPagination", styles["host"], () => props.host);
  const { activePage, totalPages, load } = props.list;
  let box: HTMLInputElement | undefined;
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
    element.value = String(activePage.get());
    // At Enter or when the box is left, not at each digit; what is no page of the list goes back.
    onCapture("change", () => {
      const page = parsePage(element.value);
      if (page === undefined || page < 1 || page > totalPages.get()) element.value = String(activePage.get());
      else if (page !== activePage.get()) goToPage(page);
    })(element);
  };
  return (
    <Show when={totalPages.signal() > 0}>
      <span {...root}>
        <FaButton icon="fa-solid fa-angle-left" label={STR_PREVIOUS} disabled={activePage.signal() <= 1} host={{ "data-slot": "back", ref: onCapture("click", back) }} />
        <div>
          <input ref={attach} class={styles["box"]} data-slot="active-page" type="number" min={1} max={totalPages.signal()} aria-label={STR_PAGE} />
          {" / "}
          {totalPages.signal()} {STR_PAGES}
        </div>
        <FaButton
          icon="fa-solid fa-angle-right"
          label={STR_NEXT}
          disabled={activePage.signal() >= totalPages.signal()}
          host={{ "data-slot": "forward", ref: onCapture("click", () => goToPage(activePage.get() + 1)) }}
        />
      </span>
    </Show>
  );
}
