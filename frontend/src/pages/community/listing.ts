// A list that grows at "See more": its first part, and more of it when it is asked for.
//
// Consumers: member-details, circle-details, community-search. Cases: listing.test.ts.
import type { Client } from "../../contract/index";
import { createAsyncLoader, type LoaderTask, type Run } from "../../lib/async-loader";
import { createMutable, type Mutable } from "../../lib/mutable";
import { acting, loading } from "./request-failed";

export interface Listed<T> {
  readonly items: readonly T[];
  /** The number of all there are. */
  readonly count: number;
  readonly hasMore: boolean;
}

export interface Listing<T> {
  /** null until loaded. */
  readonly shown: Mutable<Listed<T> | null>;
  readonly isLoading: () => boolean;
  /** The first part, which belongs to what the page needs. */
  readonly load: () => void;
  readonly loadMore: () => void;
}

/** One page, from 0, and the number of all items. */
export type BrowsePage<T> = (paging: { readonly page: number; readonly pageLimit: number }, run: Run, client: Client) => Promise<{ readonly items: readonly T[]; readonly total: number }>;

export function createListing<T extends { readonly id: string }>(pageLimit: number, browse: BrowsePage<T>, isEditing?: () => boolean): Listing<T> {
  const loader = createAsyncLoader();
  const shown = createMutable<Listed<T> | null>(null);
  const loadNext: LoaderTask = async (run, client) => {
    // Items can be added or taken away meanwhile, and a page can come back short: the page is reckoned from what is
    // there, and one without anything new is passed over.
    let page = Math.floor((shown.get()?.items.length ?? 0) / pageLimit);
    for (;;) {
      const { items, total } = await browse({ page, pageLimit }, run, client);
      const before = shown.get()?.items ?? [];
      const known = new Set(before.map(({ id }) => id));
      const added = items.filter(({ id }) => !known.has(id));
      if (added.length > 0 || items.length === 0) {
        const all = [...before, ...added];
        shown.set({ items: all, count: total, hasMore: added.length > 0 && all.length < total });
        return;
      }
      page += 1;
    }
  };
  return {
    shown,
    isLoading: loader.isLoading,
    load: () => loader.load(loading(loadNext, isEditing)),
    loadMore: () => loader.load(acting(loadNext)),
  };
}

/** Puts an item first, once. */
export function addToListing<T extends { readonly id: string }>(listing: Listing<T>, item: T): void {
  takeFromListing(listing, item.id);
  listing.shown.update((shown) => (shown === null ? null : { ...shown, items: [item, ...shown.items], count: shown.count + 1 }));
}

/** Whether the item was shown. */
export function takeFromListing<T extends { readonly id: string }>({ shown }: Listing<T>, id: string): boolean {
  const listed = shown.get();
  if (listed === null || !listed.items.some((item) => item.id === id)) return false;
  shown.set({ ...listed, items: listed.items.filter((item) => item.id !== id), count: Math.max(0, listed.count - 1) });
  return true;
}
