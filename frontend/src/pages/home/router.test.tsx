import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { SearchQueryParams } from "../../contract/index";
import { goToUrl, pushState } from "../../lib/routes";
import { mount, unmountAll } from "../../ui/overlay/testing";
import { HomeRouter } from "./router";

vi.mock("../../ui/page-header/page-header", () => ({ PageHeader: () => <i>header</i> }));
vi.mock("../../ui/page-footer/page-footer", () => ({ PageFooter: () => <i>footer</i> }));
vi.mock("./home/home", () => ({ Home: (props: { search?: SearchQueryParams | null }) => <b>{props.search === undefined ? "home" : `search ${props.search?.q ?? "null"}`}</b> }));
vi.mock("./pricing/pricing", () => ({ Pricing: (props: { route: string }) => <b>{props.route}</b> }));

beforeEach(() => {
  window.scrollTo = () => undefined;
});
afterEach(unmountAll);

const open = (url: string): string => {
  goToUrl(url);
  flush();
  const shown = document.querySelector("main b, main iframe");
  return shown instanceof HTMLIFrameElement ? shown.src : (shown?.textContent ?? "nothing");
};

it("shows the page of each URL, and none for a URL of another bundle", () => {
  goToUrl("/");
  mount(() => <HomeRouter />);
  expect(open("/")).toBe("home");
  expect(open("/home/search")).toBe("search ");
  expect(open("/home/search?q=aleph")).toBe("search aleph");
  expect(open("/home/pricing")).toBe("Individual");
  expect(open("/home/pricing/school")).toBe("Schools");
  expect(open("/home/help")).toBe("https://jewishinteractive.org/jigzi-help-center");
  expect(document.querySelector("main")?.textContent).toBe("headerfooter");
  expect(["basic", "pro", "school"].map((plan) => open(`/home/plan/${plan}`).split("/").at(-1))).toEqual(["home-2", "home-1", "home-3"]);
  expect(document.querySelector("main")?.textContent).toBe("headerfooter");
  expect(open("/kids")).toBe("nothing");
});

it("keeps the words of a damaged search", () => {
  mount(() => <HomeRouter />);
  expect(open("/home/search?q=aleph&ageRanges=not-a-uuid&isRated=maybe")).toBe("search aleph");
});

it("Back to the address a page was opened with makes it anew after it has changed the address itself", async () => {
  goToUrl("/");
  mount(() => <HomeRouter />);
  const page = document.querySelector("main b");
  pushState({ Home: { Search: { q: "bet", language: null, is_rated: null, user_id: null, age_ranges: [], affiliations: [], categories: [] } } });
  flush();
  expect(document.querySelector("main b")).toBe(page);
  await new Promise((resolve) => {
    window.addEventListener("popstate", resolve, { once: true });
    window.history.back();
  });
  flush();
  expect(window.location.pathname).toBe("/");
  expect(document.querySelector("main b")?.textContent).toBe("home");
  expect(document.querySelector("main b")).not.toBe(page);
});
