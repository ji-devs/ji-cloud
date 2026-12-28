import { afterEach, expect, it, vi } from "vitest";
import { createListing, type Listing } from "./listing";
import { orFail, pageFailure } from "./request-failed";
import { settle } from "./testing";

const toastError = vi.hoisted(() => vi.fn());
vi.mock("../../ui/toasts/toasts", () => ({ error: toastError }));
afterEach(() => pageFailure.set(false));

const ids = (listing: Listing<{ id: string }>): string[] => (listing.shown.get()?.items ?? []).map(({ id }) => id);

it("passes over a page without anything new, and stops at an empty one", async () => {
  // The second page comes back short, and the number is too high.
  const pages: Record<number, string[]> = { 0: ["a", "b"], 1: ["c"], 2: ["d", "e"] };
  const browse = vi.fn(({ page }: { page: number }) => Promise.resolve({ items: (pages[page] ?? []).map((id) => ({ id })), total: 7 }));
  const listing = createListing(2, browse);
  listing.load();
  await settle();
  listing.loadMore();
  await settle();
  expect(ids(listing)).toEqual(["a", "b", "c"]);
  listing.loadMore();
  await settle();
  expect([ids(listing), listing.shown.get()?.hasMore]).toEqual([["a", "b", "c", "d", "e"], true]);
  listing.loadMore();
  await settle();
  expect([ids(listing).length, listing.shown.get()?.hasMore]).toEqual([5, false]);
  expect(browse.mock.calls.map(([{ page }]) => page)).toEqual([0, 1, 1, 2, 2, 3]);
});

it("the page fails without the first part, and keeps what is there without the next", async () => {
  let isFailing = false;
  const listing = createListing(1, ({ page }) => Promise.resolve(orFail(isFailing ? { ok: false, error: null } : { ok: true, value: { items: [{ id: String(page) }], total: 2 } })));
  listing.load();
  await settle();
  isFailing = true;
  listing.loadMore();
  await settle();
  expect([ids(listing), toastError.mock.calls.length, pageFailure.get()]).toEqual([["0"], 1, false]);
  listing.load();
  await settle();
  expect(pageFailure.get()).toBe(true);
});
