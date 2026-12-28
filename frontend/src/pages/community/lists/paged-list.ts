// A list that is shown page by page: the state and requests of the members, circles and courses lists
// (frontend/apps/crates/entry/community/src/{members,circle,courses}_list/{state,actions}.rs).
//
// Consumers: members-list, circles-list, courses-list, community-pagination. Cases: paged-list.test.ts.
import type { Client } from "../../../contract/index";
import { createAsyncLoader, type LoaderTask, type Run } from "../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { acting, loading } from "../request-failed";

const ITEMS_PER_PAGE = 20;

export interface Paging {
  /** From 0. */
  readonly page: number;
  readonly pageLimit: number;
}

export interface PagedListOptions<T> {
  /** One page and the number of all items. */
  readonly browse: (paging: Paging, run: Run, client: Client) => Promise<{ readonly items: readonly T[]; readonly total: number }>;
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
  /** Puts a new item first. */
  add(item: T): void;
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
  // The page shown last, to go back to when another one can't load.
  let loaded: { readonly page: number; readonly items: readonly T[] } | undefined;
  const setTotal = (total: number): void => {
    totalPages.set(pageCount(total, ITEMS_PER_PAGE));
    totalCount.set(total);
  };
  return {
    items,
    activePage,
    totalPages,
    totalCount,
    load: () => {
      items.set(null);
      const page = activePage.get();
      const browse: LoaderTask = async (run, client) => {
        const answer = await options.browse({ page: page - 1, pageLimit: ITEMS_PER_PAGE }, run, client);
        loaded = { page, items: answer.items };
        items.set(answer.items);
        setTotal(answer.total);
      };
      const last = loaded;
      if (last === undefined) loader.load(loading(browse));
      else
        loader.load(
          acting(browse, () => {
            activePage.set(last.page);
            items.set(last.items);
          }),
        );
    },
    add: (item) => {
      const shown = items.get();
      // While a page loads, that page brings it.
      if (shown === null) return;
      const more = [item, ...shown].slice(0, ITEMS_PER_PAGE);
      loaded = { page: activePage.get(), items: more };
      items.set(more);
      setTotal((totalCount.get() ?? 0) + 1);
    },
  };
}
