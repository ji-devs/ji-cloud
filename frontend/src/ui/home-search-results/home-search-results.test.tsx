import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { byText, click, get, mount, stubBrowser, unmountAll } from "../overlay/testing";
import { HomeSearchResults, type HomeSearchResultsProps } from "./home-search-results";
import { HomeSearchResultsSection } from "../home-search-results-section/home-search-results-section";

beforeEach(stubBrowser);
afterEach(unmountAll);

const heading = (props: HomeSearchResultsProps): string => {
  mount(() => <HomeSearchResults {...props} />);
  const text = get("h1", HTMLElement).textContent.replace(/\s+/g, " ").trim();
  unmountAll();
  return text;
};

it("says what was found, or that nothing was", () => {
  expect(heading({ jigCount: 1 })).toBe("We found 1 JIG");
  expect(heading({ jigCount: 2, resourceCount: 1, query: "aleph" })).toBe("We found 2 JIGs and 1 Resource for aleph");
  expect(heading({ playlistCount: 3, jigCount: 2, resourceCount: 4 })).toBe("We found 3 Playlists, 2 JIGs and 4 Resources");
  expect(heading({ query: " " })).toBe("Oh snap! We couldn't find any matches");
  expect(heading({ query: "x", isRated: false })).toBe('Oh snap! We couldn\'t find any matches for "x".');
  expect(heading({ query: "x" })).toContain("Try selecting All instead of Top Rated");
  expect(heading({ loading: true, jigCount: 1 })).toBe("So many great JIGs and resources to sift through...");
});

it("the words, the numbers and the spaces are text nodes of their own", () => {
  mount(() => <HomeSearchResults playlistCount={2} jigCount={12} resourceCount={1} query="a" />);
  const nodes = (parent: Element): unknown[] => [...parent.childNodes].map((node) => (node instanceof Element ? nodes(node) : node.textContent)).filter((text) => text !== "");
  // The comments beside the two spaces keep them out of Chromium's accessibility tree.
  const and = [...get("h1", HTMLElement).childNodes].find((node) => node.textContent === "and");
  expect([and?.previousSibling?.nodeType, and?.nextSibling?.nodeType]).toEqual([Node.COMMENT_NODE, Node.COMMENT_NODE]);
  expect(nodes(get("h1", HTMLElement))).toEqual(["We found", " ", ["2", " ", "Playlists"], ", ", ["12", " ", "JIGs"], " ", "and", " ", ["1", " ", "Resource"], " ", "for", " ", ["a"]]);
});

it("a count scrolls to its section", () => {
  const scrolled = vi.fn();
  Element.prototype.scrollIntoView = function scrollIntoView() {
    scrolled(this.getAttribute("data-kind"));
  };
  mount(() => (
    <HomeSearchResults jigCount={2} resourceCount={1}>
      <HomeSearchResultsSection kind="jig" resultsCount={2} />
      <HomeSearchResultsSection kind="resource" resultsCount={1} />
    </HomeSearchResults>
  ));
  click(byText("1 Resource"));
  expect(scrolled.mock.calls).toEqual([["resource"]]);
  expect(byText("(1)").parentElement?.textContent).toBe("Resource Library (1)");
});
