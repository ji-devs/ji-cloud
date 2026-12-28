import { afterEach, expect, it, vi } from "vitest";
import { scrollInList } from "./scroll";

afterEach(() => document.body.replaceChildren());

function listWith(top: number, bottom: number) {
  document.body.innerHTML = '<main style="overflow-y: auto"><div style="overflow-y: auto"><p></p></div></main>';
  const [page, list, item] = ["main", "div", "p"].map((name) => document.querySelector(name));
  if (!page || !list || !item) throw new Error("no list");
  const scrolls = { page: vi.fn(), list: vi.fn() };
  page.scrollBy = scrolls.page;
  list.scrollBy = scrolls.list;
  list.getBoundingClientRect = () => new DOMRect(0, 100, 10, 200);
  item.getBoundingClientRect = () => new DOMRect(0, top, 10, bottom - top);
  return { item, scrolls };
}

it.each([
  ["start", 150, 170, [[{ top: 50 }]]],
  ["nearest", 150, 170, []],
  ["nearest", 60, 80, [[{ top: -40 }]]],
  ["nearest", 310, 330, [[{ top: 30 }]]],
] as const)("%s: an item at %i to %i scrolls its own list only", (to, top, bottom, expected) => {
  const { item, scrolls } = listWith(top, bottom);
  scrollInList(item, to);
  expect(scrolls.list.mock.calls).toEqual(expected);
  expect(scrolls.page).not.toHaveBeenCalled();
});
