import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Category } from "../../contract/index";
import { createMutable } from "../../lib/mutable";
import { OverlayContainer } from "../overlay-container/overlay-container";
import { click, get, mount, stubBrowser, unmountAll } from "../overlay/testing";
import { CategoriesInput } from "./categories-input";
import { filterCategories, flattenCategories } from "./options";

const category = (id: string, name: string, children: Category[] = []): Category => ({ id, name, children, user_scopes: [], created_at: "", updated_at: null });
const TREE = [category("h", "Holidays", [category("c", "Chanukah", [category("s", "Songs")])]), category("a", "Aleph")];

beforeEach(stubBrowser);
afterEach(unmountAll);

it("lists every category after its parents, with their names before its own", () => {
  expect(flattenCategories(TREE)).toEqual([
    { id: "h", name: "Holidays" },
    { id: "c", name: "Holidays Chanukah" },
    { id: "s", name: "Holidays Chanukah Songs" },
    { id: "a", name: "Aleph" },
  ]);
});

it("finds a text in any case and cuts the name around the first place", () => {
  expect(filterCategories(flattenCategories(TREE), "CHAN")).toEqual([
    { id: "c", before: "Holidays ", match: "Chan", after: "ukah" },
    { id: "s", before: "Holidays ", match: "Chan", after: "ukah Songs" },
  ]);
  expect(filterCategories([{ id: "x", name: "חנוכה Chag" }], "chag")).toEqual([{ id: "x", before: "חנוכה ", match: "Chag", after: "" }]);
});

it("moves the match after a letter whose lower case is longer (PB-Q-_shared-chrome-46)", () => {
  // İ is two bytes, its lower case three.
  expect(filterCategories([{ id: "x", name: "İabc" }], "a")).toEqual([{ id: "x", before: "İa", match: "b", after: "c" }]);
});

const options = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-component="InputAutocompleteOption"]')];

it("empties on focus, filters, toggles on the check box only, and shows the value again when left", async () => {
  const selected = createMutable<ReadonlySet<string>>(new Set(["a"]));
  const onToggle = vi.fn((id: string) => { selected.set(new Set([id])); });
  mount(() => (
    <>
      <OverlayContainer />
      <CategoriesInput value="Aleph" placeholder="Select" categories={TREE} selected={selected.signal()} onToggle={onToggle} />
      <button>elsewhere</button>
    </>
  ));
  const input = get("input", HTMLInputElement);
  expect(input.value).toBe("Aleph");
  input.focus();
  flush();
  expect(input.value).toBe("");
  expect(options().map(({ dataset }) => dataset["selected"])).toEqual([undefined, undefined, undefined, ""]);
  input.value = "song";
  input.dispatchEvent(new Event("input", { bubbles: true }));
  flush();
  expect(options().map(({ textContent }) => textContent)).toEqual(["Holidays Chanukah Songs"]);
  click(get('[data-component="InputAutocompleteOption"] div', HTMLElement));
  expect(onToggle).not.toHaveBeenCalled();
  click(get('[data-component="InputAutocompleteOption"] > span', HTMLElement));
  expect(onToggle).toHaveBeenCalledExactlyOnceWith("s");
  expect(options()[0]?.dataset["selected"]).toBe("");
  get("button", HTMLButtonElement).focus();
  await new Promise((resolve) => setTimeout(resolve));
  flush();
  expect(options()).toEqual([]);
  expect(input.value).toBe("Aleph");
  // The search is still the earlier one, while the field is empty.
  input.focus();
  flush();
  expect(input.value).toBe("");
  expect(options()).toHaveLength(1);
});
