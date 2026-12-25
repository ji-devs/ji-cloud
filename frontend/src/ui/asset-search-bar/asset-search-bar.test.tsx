import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { byText, click, get, mount, stubBrowser, unmountAll } from "../overlay/testing";
import { AssetSearchBar } from "./asset-search-bar";
import { RatedToggle } from "./rated-toggle";
import { createSearchSelected, jigSearchQuery } from "./search-selected";

vi.mock("../../lib/metadata", () => ({
  getAgeRanges: () => Promise.resolve([{ id: "age-1", display_name: "K-2" }, { id: "age-2", display_name: "3-5" }]),
}));

beforeEach(stubBrowser);
afterEach(unmountAll);

const shown = (slot: string): string => get(`[data-slot="${slot}"] [data-slot="anchor"]`, HTMLElement).textContent.trim();
const option = (text: string): HTMLElement => {
  const element = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((candidate) => candidate.textContent.trim() === text);
  if (element === undefined) throw new Error(`no option ${text}`);
  return element;
};

it("collects ages and a language, and shows what is chosen; 'All' takes it back", async () => {
  const selected = createSearchSelected();
  const onSearch = vi.fn();
  mount(() => <AssetSearchBar selected={selected} onSearch={onSearch} />);
  await Promise.resolve();
  flush();
  expect([shown("age"), shown("language")]).toEqual(["All ages", "All languages"]);
  click(option("K-2"));
  click(option("3-5"));
  click(option("Hebrew"));
  expect([shown("age"), shown("language")]).toEqual(["K-2, 3-5", "Hebrew"]);
  expect(jigSearchQuery(selected, 2)).toEqual({ page: 2, ageRanges: "age-1,age-2", language: "he" });
  click(option("K-2"));
  click(option("English"));
  expect([shown("age"), shown("language")]).toEqual(["3-5", "English"]);
  click(option("All ages"));
  click(option("All languages"));
  expect([shown("age"), shown("language")]).toEqual(["All ages", "All languages"]);
  expect(jigSearchQuery(selected, 0)).toEqual({ page: 0 });
  expect(onSearch).not.toHaveBeenCalled();
});

it("searches with Enter and with the button, for the words as they are then", () => {
  const selected = createSearchSelected();
  const searched: (string | undefined)[] = [];
  mount(() => <AssetSearchBar selected={selected} onSearch={() => searched.push(jigSearchQuery(selected, 0).q)} />);
  const input = get("input", HTMLInputElement);
  input.value = " aleph ";
  input.dispatchEvent(new InputEvent("input", { bubbles: true }));
  const submit = new SubmitEvent("submit", { bubbles: true, cancelable: true });
  get("form", HTMLFormElement).dispatchEvent(submit);
  expect(submit.defaultPrevented).toBe(true);
  click(byText("Search"));
  expect(searched).toEqual([" aleph ", " aleph "]);
});

it("each side of the switch searches, also the chosen one", () => {
  const selected = createSearchSelected();
  const searched: (boolean | undefined)[] = [];
  mount(() => <RatedToggle selected={selected} slot="rated" onSearch={() => searched.push(jigSearchQuery(selected, 0).isRated)} />);
  click(byText("All"));
  click(byText("Top rated"));
  click(byText("Top rated"));
  click(byText("All"));
  expect(searched).toEqual([undefined, true, true, undefined]);
});
