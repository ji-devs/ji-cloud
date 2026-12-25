import { afterEach, beforeEach, expect, it } from "vitest";
import type { RouteImageSearchQuery } from "../../../../contract/index";
import { get, mount, stubBrowser } from "../../../../ui/overlay/testing";
import { cleanUp, press, settle, startServer, takeSent, type FakeServer } from "../../users/testing";
import { hasCrashed, isLoading, makeImage, named, partOf, textOf, textsOf, type, uuid } from "../testing";
import { emptyQuery, toSearchRequest } from "../search-query";
import { goToPage } from "./actions";
import { ImageSearchPage } from "./search";
import { createSearchState } from "./state";

const SEARCH = "GET /v1/image";
let server: FakeServer;
beforeEach(() => {
  stubBrowser();
  server = startServer();
  const images = [makeImage(1, { publish_at: "2024-01-01T00:00:00Z" }), makeImage(2)].map((metadata) => ({ metadata }));
  server.answers = { [SEARCH]: { images, pages: 3, total_image_count: 25 } };
  window.history.replaceState(null, "", "/admin/image-search");
});
afterEach(cleanUp);

async function open(query: RouteImageSearchQuery | null = null): Promise<void> {
  mount(() => <ImageSearchPage query={query} />);
  await settle();
}
const sentQueries = (): string[] => takeSent(server).map((line) => new URL(line.split(" ")[1] ?? "", "http://x").search);
const box = (): HTMLInputElement => get('input[type="number"]', HTMLInputElement);

it("searches at once, puts it into the address, and shows count, pages and pictures", async () => {
  const entries = window.history.length;
  await open();
  expect([sentQueries(), window.history.length - entries, isLoading()]).toEqual([["?q="], 0, false]);
  expect(textOf(partOf("ImageSearch"))).toContain("We found25images for");
  expect(textsOf('[data-component="SearchImageCell"]')).toEqual(["Image 1", "Image 2"]);
  expect([...document.querySelectorAll("a[data-slot='images']")].map((link) => link.getAttribute("href"))).toEqual([`/admin/image-meta/${uuid(1)}/false`, `/admin/image-meta/${uuid(2)}/false`]);
  expect(box().value).toBe("1");
});

it("a search, a filter and a page each ask again; the first two start at page 1", async () => {
  await open({ ...emptyQuery("sun"), page: 1 });
  expect(box().value).toBe("2");
  await press(named("ImageSearchPublishFilter", "Show published"));
  expect(textOf(get('[data-slot="publish-filter"] section', HTMLElement))).toBe("Show published");
  type(box(), "3", true);
  await settle();
  get('input[type="search"]', HTMLInputElement).value = "moon";
  get("form", HTMLFormElement).requestSubmit();
  await settle();
  await press(named("ImageSearchPublishFilter", "Show saved"));
  await press(named("ImageSearchPublishFilter", "Show all"));
  expect(sentQueries()).toEqual([
    "?q=sun&page=1",
    "?q=sun&isPublished=true",
    "?q=sun&page=2&isPublished=true",
    "?q=moon&isPublished=true",
    "?q=moon&isPublished=false",
    "?q=moon",
  ]);
});

it("a page typed as 1.5 and a failed search are a crash", async () => {
  const state = createSearchState(null);
  expect(() => goToPage(state, "1.5")).toThrow("unwrap_ji");
  goToPage(state, "+2");
  expect(state.query.get().page).toBe(1);
  server.answers = {};
  await open();
  expect(hasCrashed()).toBe(true);
});

it("the request leaves out what is empty and joins the lists", () => {
  expect(toSearchRequest({ ...emptyQuery("a"), size: "Canvas", styles: [uuid(1), uuid(2)], tags: [0, 4], tags_priority: [3], is_premium: false, page_limit: 5 })).toEqual({
    q: "a",
    size: "Canvas",
    styles: `${uuid(1)},${uuid(2)}`,
    tags: "0,4",
    tagsPriority: "3",
    isPremium: false,
    pageLimit: 5,
  });
});
