import { expect, it, vi } from "vitest";
import { orFail, pageFailure } from "../request-failed";
import { settle } from "../testing";
import { parsePage } from "./community-pagination";
import { createPagedList, pageCount } from "./paged-list";

it("counts the pages in 32-bit floats", () => {
  expect([0, 1, 20, 21, 40].map((total) => pageCount(total, 20))).toEqual([0, 1, 1, 2, 2]);
  // 16777217 is no f32: it is 16777216, exactly 838860.8 pages.
  expect(pageCount(16777217, 16)).toBe(1048576);
});

it("takes only what u32 can parse as a page", () => {
  expect(["3", "+3", "0", "", "-1", "1.5", "1e2", " 1", "4294967295", "4294967296"].map(parsePage)).toEqual([3, 3, 0, undefined, undefined, undefined, undefined, undefined, 4294967295, undefined]);
});

it.each([
  [true, null],
  [false, ["page 0"]],
])("clearsWhileLoading %s leaves %j while the next page loads", async (clearsWhileLoading, meanwhile) => {
  const browse = vi.fn((paging: { page: number }) => Promise.resolve({ items: [`page ${paging.page}`], total: 41 }));
  const list = createPagedList<string>({ clearsWhileLoading, browse });
  list.load();
  await settle();
  expect([list.items.get(), list.totalPages.get(), list.totalCount.get()]).toEqual([["page 0"], 3, 41]);
  list.activePage.set(2);
  list.load();
  expect(list.items.get()).toEqual(meanwhile);
  await settle();
  expect(list.items.get()).toEqual(["page 1"]);
  // PB-Q-community-15
  list.activePage.set(0);
  list.load();
  await settle();
  expect(browse.mock.lastCall?.[0]).toEqual({ page: 4294967295, pageLimit: 20 });
});

it("goes back to the page shown last when another one fails; without one the page has failed", async () => {
  let isFailing = false;
  const browse = vi.fn(({ page }: { page: number }) => Promise.resolve(orFail(isFailing ? { ok: false, error: null } : { ok: true, value: { items: [page], total: 41 } })));
  const list = createPagedList<number>({ clearsWhileLoading: true, browse });
  list.load();
  await settle();
  isFailing = true;
  list.activePage.set(2);
  list.load();
  await settle();
  expect([list.items.get(), list.activePage.get(), pageFailure.get()]).toEqual([[0], 1, false]);
  createPagedList<number>({ clearsWhileLoading: true, browse }).load();
  await settle();
  expect(pageFailure.get()).toBe(true);
  pageFailure.set(false);
});
