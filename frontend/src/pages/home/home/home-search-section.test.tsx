import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createMutable } from "../../../lib/mutable";
import { byText, click, get, mount, stubBrowser, unmountAll } from "../../../ui/overlay/testing";
import { HomeSearchSection } from "./home-search-section";

beforeEach(stubBrowser);
afterEach(unmountAll);

it("says how many JIGs there are once that is known", () => {
  const count = createMutable<number | null>(null);
  mount(() => <HomeSearchSection mode="home" resultsCount={count.signal()} user="" searchBar={<form data-slot="search-bar" />} />);
  const text = (): string => get("h4", HTMLElement).textContent;
  expect(text()).toBe("Make learning awesome");
  count.set(7);
  flush();
  expect(text()).toBe("Make learning awesome with 7 JIGs");
  count.set(12);
  flush();
  expect(text()).toBe("Make learning awesome with 12 JIGs");
});

it("names the person whose assets are searched, with a way out", () => {
  const everybody = vi.fn();
  mount(() => <HomeSearchSection mode="results" resultsCount={null} user="Dana" onSearchEverybody={everybody} searchBar={<form data-slot="search-bar" />} />);
  expect(get("p", HTMLElement).textContent).toContain("Searching within Dana's creations");
  click(byText("Search all JIGs"));
  expect(everybody).toHaveBeenCalledTimes(1);
});
