// A list that is shown page by page: the state and requests of the members, circles and courses lists
// (frontend/apps/crates/entry/community/src/{members,circle,courses}_list/{state,actions}.rs).
//
// Consumers: members-list, circles-list, courses-list, community-pagination. Cases: paged-list.test.ts.
import type { Client } from "../../../contract/index";
import { createAsyncLoader, type Run } from "../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../lib/mutable";

const ITEMS_PER_PAGE = 20;

export interface Paging {
  /** From 0. */
  readonly page: number;
  readonly pageLimit: number;
}

export interface PagedListOptions<T> {
  /** One page and the number of all items. */
  readonly browse: (paging: Paging, run: Run, client: Client) => Promise<{ readonly items: readonly T[]; readonly total: number }>;
  /** Shows the progress bar again while another page loads. */
  readonly clearsWhileLoading: boolean;
}

export interface PagedList<T> {
  /** null while loading. */
  readonly items: Mutable<readonly T[] | null>;
  /** From 1. */
  readonly activePage: Mutable<number>;
  readonly totalPages: Mutable<number>;
  /** null until loaded. */
  readonly totalCount: Mutable<number | null>;
  /** Loads the active page. */
  load(): void;
}

/** page_count: in f32, as the Rust computes it. */
export function pageCount(total: number, itemsPerPage: number): number {
  return Math.ceil(Math.fround(Math.fround(total) / itemsPerPage));
}

export function createPagedList<T>(options: PagedListOptions<T>): PagedList<T> {
  const loader = createAsyncLoader();
  const items = createMutable<readonly T[] | null>(null);
  const activePage = createMutable(1);
  const totalPages = createMutable(0);
  const totalCount = createMutable<number | null>(null);
  return {
    items,
    activePage,
    totalPages,
    totalCount,
    load: () => {
      if (options.clearsWhileLoading) items.set(null);
      loader.load(async (run, client) => {
        // Legacy behavior: page 0 asks for page 4294967295, u32 arithmetic (members_list/dom.rs:95-103, PB-Q-community-15).
        const answer = await options.browse({ page: (activePage.get() - 1) >>> 0, pageLimit: ITEMS_PER_PAGE }, run, client);
        items.set(answer.items);
        totalPages.set(pageCount(answer.total, ITEMS_PER_PAGE));
        totalCount.set(answer.total);
      });
    },
  };
}
