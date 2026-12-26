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

it("cuts at the right place after a letter whose lower case is longer", () => {
  expect(filterCategories([{ id: "x", name: "İabc" }], "a")).toEqual([{ id: "x", before: "İ", match: "a", after: "bc" }]);
});

const options = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-component="InputAutocompleteOption"]')];

it("empties on focus, filters, toggles on a click or a key, and shows the value again when left", async () => {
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
  expect(onToggle).toHaveBeenCalledExactlyOnceWith("s");
  expect(options()[0]?.dataset["selected"]).toBe("");
  options()[0]?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  expect(onToggle).toHaveBeenCalledTimes(2);
  get("button", HTMLButtonElement).focus();
  await new Promise((resolve) => setTimeout(resolve));
  flush();
  expect(options()).toEqual([]);
  expect(input.value).toBe("Aleph");
  input.focus();
  flush();
  expect(input.value).toBe("");
  expect(options()).toHaveLength(4);
});

it("goes through the options with the arrows, and closes with Escape", () => {
  mount(() => (
    <>
      <OverlayContainer />
      <CategoriesInput value="Aleph" placeholder="Select" categories={TREE} selected={new Set()} onToggle={() => undefined} />
    </>
  ));
  const input = get("input", HTMLInputElement);
  const press = (key: string): boolean => {
    const goesOn = (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    flush();
    return goesOn;
  };
  const place = (): number | "input" => (document.activeElement === input ? "input" : options().findIndex((option) => option === document.activeElement));
  input.focus();
  input.value = "ha";
  input.dispatchEvent(new Event("input", { bubbles: true }));
  flush();
  expect([press("ArrowDown"), place()]).toEqual([false, 0]);
  expect([press("ArrowDown"), place()]).toEqual([false, 1]);
  press("ArrowUp");
  press("ArrowUp");
  // The search is still there.
  expect([place(), input.value]).toEqual(["input", "ha"]);
  press("ArrowDown");
  press("Escape");
  expect([place(), options().length, input.value]).toEqual(["input", 0, "Aleph"]);
  input.value = "Alephs";
  input.dispatchEvent(new InputEvent("input", { data: "s", bubbles: true }));
  flush();
  expect([input.value, options().length]).toEqual(["s", 3]);
  press("Escape");
  press("ArrowDown");
  expect([place(), options().length]).toEqual(["input", 4]);
});
