import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it } from "vitest";
import { createMutable } from "../../../lib/mutable";
import { get, mount, stubBrowser, unmountAll } from "../../../ui/overlay/testing";
import { HomeSearchSection } from "./home-search-section";

beforeEach(stubBrowser);
afterEach(unmountAll);

it("the words, the number and the spaces are text nodes of their own; the space after the number is in it", () => {
  const count = createMutable(7);
  mount(() => <HomeSearchSection mode="home" resultsCount={count.signal()} user="" searchBar={<form data-slot="search-bar" />} />);
  const nodes = (parent: Element): unknown[] => [...parent.childNodes].map((node) => (node instanceof Element ? nodes(node) : node.textContent)).filter((text) => text !== "");
  expect(nodes(get("h4", HTMLElement))).toEqual(["Make learning awesome with", " ", [" ", "7", " "], " ", "lessons"]);
  count.set(12);
  flush();
  expect(nodes(get("h4", HTMLElement))).toEqual(["Make learning awesome with", " ", [" ", "12", " "], " ", "lessons"]);
});
