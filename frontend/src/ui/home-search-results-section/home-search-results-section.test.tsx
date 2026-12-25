import { flush, For } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createMutable } from "../../lib/mutable";
import { click, component, get, mount, unmountAll } from "../overlay/testing";
import { HomeSearchResultsSection } from "./home-search-results-section";

let narrow = true;
beforeEach(() => {
  narrow = true;
  window.matchMedia = vi.fn((query: string) => ({ matches: narrow, media: query }) as MediaQueryList);
});
afterEach(unmountAll);

const results = (): HTMLElement => get('[data-component="HomeSearchResultsSection"] > div:has(> [data-slot])', HTMLElement);

function mountRow() {
  const cards = createMutable([0, 1]);
  mount(() => (
    <HomeSearchResultsSection kind="playlist" resultsCount={2} mobileRow pagination={<button data-slot="pagination"><i>more</i></button>} loadMore={<b data-slot="load-more" />}>
      <For each={cards.signal()}>{(at) => <p data-slot="results" id={`card-${at}`} />}</For>
    </HomeSearchResultsSection>
  ));
  const scrollBy = vi.fn();
  Object.assign(results(), { scrollBy, scrollTo: vi.fn() });
  const add = async (): Promise<void> => {
    cards.update((all) => [...all, all.length]);
    flush();
    for (const [at, card] of [...results().querySelectorAll("p")].entries()) card.getBoundingClientRect = () => new DOMRect(at * 100, 0, 90, 90);
    await Promise.resolve();
  };
  return { add, scrollBy };
}

it("titles its assets and counts them", () => {
  mountRow();
  expect(get("h2", HTMLElement).textContent).toBe("Playlists (2)");
  expect(component("HomeSearchResultsSection").dataset).toMatchObject({ kind: "playlist", mobileRow: "" });
  expect(document.querySelector('[data-slot="load-more"]')).not.toBeNull();
});

it("shows the first new card once after the tile of a phone's row", async () => {
  const { add, scrollBy } = mountRow();
  await add();
  expect(scrollBy).not.toHaveBeenCalled();
  click(get('[data-slot="pagination"] i', HTMLElement));
  await add();
  await add();
  expect(scrollBy).toHaveBeenCalledTimes(1);
  expect(scrollBy.mock.calls[0]).toMatchObject([{ left: expect.closeTo(300) as number }]);
});

it("a wide screen stays where it is", async () => {
  narrow = false;
  const { add, scrollBy } = mountRow();
  click(get('[data-slot="pagination"]', HTMLElement));
  await add();
  expect(scrollBy).not.toHaveBeenCalled();
});

it("the arrow goes back to the start and works only when the row is scrolled", () => {
  mountRow();
  const arrow = get('button[aria-label="Return to start of results"]', HTMLButtonElement);
  expect(arrow.disabled).toBe(true);
  results().scrollLeft = 40;
  results().dispatchEvent(new Event("scroll"));
  flush();
  expect(arrow.disabled).toBe(false);
  click(arrow);
  expect(results().scrollTo).toHaveBeenCalledWith({ left: 0, behavior: "smooth" });
});

it("a strip has its heading and results only", () => {
  mount(() => (
    <HomeSearchResultsSection strip mobileRow heading={<h3 data-slot="heading">Mine</h3>} loadMore={<b data-slot="load-more" />}>
      <p data-slot="results" />
    </HomeSearchResultsSection>
  ));
  const section = component("HomeSearchResultsSection");
  expect([...section.children].map((child) => child.localName)).toEqual(["h3", "div"]);
  expect(section.dataset).toMatchObject({ kind: "jig", strip: "" });
});
