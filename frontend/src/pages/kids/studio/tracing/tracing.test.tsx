import { afterEach, beforeEach, expect, it } from "vitest";
import type { Body, TracingModuleData } from "../../../../contract/index";
import { button, fakeApi, find, press, queryAll, settle, stubKidsBrowser, textOf, type FakeApi } from "../../testing";
import { saveAndLeave } from "../actions";
import { alertText, answers, canGoOn, chooseActivity, closeStudios, lastSaved, openNew, openSaved } from "../testing";

let api: FakeApi;
beforeEach(() => {
  stubKidsBrowser();
  api = fakeApi();
  api.replies = answers();
});
afterEach(closeStudios);

const signs = (): HTMLElement[] => queryAll("section [dir] > button[aria-label]");
const chosen = (): (string | null)[] => queryAll('[role="status"] span[title]').map((element) => element.getAttribute("title"));
const isPressed = (name: string): boolean => button(name).getAttribute("aria-pressed") === "true";

function contentOf(body: Body): NonNullable<TracingModuleData["content"]> {
  if (!("tracing" in body) || body.tracing.content === null) throw new Error("no tracing");
  return body.tracing.content;
}

it("offers four sets, and lists what is chosen in the order it was tapped", () => {
  openNew();
  chooseActivity("Tracing");
  expect(isPressed("אבג")).toBe(true);
  expect(signs()).toHaveLength(27);
  expect(signs()[0]?.parentElement?.dir).toBe("rtl");
  expect(textOf("main > section > div:last-child > p")).toBe("Choose at least one.");
  expect(document.querySelector('[role="status"]')).toBeNull();
  press("א");
  press("ABC");
  expect(signs()[0]?.parentElement?.dir).toBe("ltr");
  press("A");
  press("123");
  press("7");
  press("Shapes");
  press("Heart");
  expect(chosen()).toEqual(["א", "A", "7", "Heart"]);
  expect(find('[role="status"]').textContent).toContain("Chosen:");
  expect(queryAll('[role="status"] svg path')).toHaveLength(2);
  expect(queryAll('[role="status"] bdi').map(({ textContent }) => textContent)).toEqual(["א", "A", "7"]);
  expect(canGoOn()).toBe(true);
  press("ABC");
  expect(isPressed("A")).toBe(true);
  press("A");
  expect(isPressed("A")).toBe(false);
  expect(chosen()).toEqual(["א", "7", "Heart"]);
});

it("takes six at most", () => {
  openNew();
  chooseActivity("Tracing");
  for (const letter of ["א", "ב", "ג", "ד", "ה", "ו", "ז"]) press(letter);
  expect(chosen()).toEqual(["א", "ב", "ג", "ד", "ה", "ו"]);
  expect(alertText()).toBe("You can choose 6. Tap one again to take it out.");
  press("א");
  expect(alertText()).toBe("");
  expect(chosen()).toHaveLength(5);
});

it("saves the strokes of the signs and the set that is open, and opens them", async () => {
  const first = openNew();
  chooseActivity("Tracing");
  press("א");
  press("Shapes");
  press("Heart");
  saveAndLeave(first.studio);
  await settle();
  const { title, body } = lastSaved(api);
  const { source, selection, items, base } = contentOf(body);
  expect(title).toBe("My Tracing");
  expect([source, selection, base.stickers]).toEqual([{ BuiltIn: { set: "Shapes", case: "Upper" } }, "Pick", []]);
  expect(items.map(({ label, lane_width }) => [label, lane_width])).toEqual([
    ["א", 80],
    ["Heart", 140],
  ]);
  expect(items[0]?.strokes.map(({ path }) => path)).toEqual(["M690 300 L560 590", "M320 300 L700 780", "M455 470 L320 780"]);
  expect(items[1]?.strokes).toHaveLength(2);
  expect(new Set(items.map(({ id }) => id)).size).toBe(2);
  first.leave();
  const { studio, resume } = openSaved(body, { kind: "Tracing" });
  expect(isPressed("Shapes")).toBe(true);
  expect(isPressed("Heart")).toBe(true);
  expect(chosen()).toEqual(["א", "Heart"]);
  press("ABC");
  expect(studio.changed.get()).toBe(false);
  press("Back");
  expect(resume).toHaveBeenCalledOnce();
});

it("starts empty for a saved JIG without a content", () => {
  openSaved({ tracing: { content: null } } as Body, { kind: "Tracing" });
  expect(chosen()).toEqual([]);
  expect(isPressed("אבג")).toBe(true);
  expect(find<HTMLInputElement>("label input").value).toBe("Zoo");
});
