import { flush } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import { get, mount, unmountAll } from "../overlay/testing";
import { InputLocation } from "./input-location";
import type { PlacesLibrary } from "./places-api";

const SAVED = JSON.stringify({ input: "Haifa", place: { address_components: [] } });

function google(fetchFields: () => Promise<void> = () => Promise.resolve()): ReturnType<typeof vi.fn> {
  const prediction = (text: string, placeId: string, secondaryText: unknown) => ({ placePrediction: { placeId, text: { text }, secondaryText } });
  const fetchSuggestions = vi.fn(() => Promise.resolve({ suggestions: [prediction("Paris, France", "p1", { text: "France" }), prediction("France", "p2", null), prediction("Paris, TX", "p3", { text: "TX" })] }));
  class Place {
    addressComponents = [{ longText: "France", shortText: "FR", types: ["country"] }, {}];
    fetchFields = fetchFields;
  }
  const places: PlacesLibrary = { AutocompleteSuggestion: { fetchAutocompleteSuggestions: fetchSuggestions }, Place };
  window.google = { maps: { places } };
  return fetchSuggestions;
}

const field = (): HTMLInputElement => get("input", HTMLInputElement);
const lines = (): (string | null)[] => [...document.querySelectorAll("li")].map((line) => line.textContent);
async function settle(): Promise<void> {
  // The field waits for a pause in the typing.
  await new Promise((resolve) => setTimeout(resolve, 270));
  flush();
}
async function write(text: string): Promise<void> {
  field().value = text;
  field().dispatchEvent(new InputEvent("input", { bubbles: true }));
  flush();
}
const press = (key: string): boolean => {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  field().dispatchEvent(event);
  flush();
  return event.defaultPrevented;
};

afterEach(() => {
  unmountAll();
  delete window.google;
});

it("suggests places and countries, and gives the chosen one in the saved shape", async () => {
  const fetchSuggestions = google();
  const onGoogleLocation = vi.fn();
  const onInput = vi.fn();
  mount(() => <InputLocation locationAsString={SAVED} onInput={onInput} onGoogleLocation={onGoogleLocation} />);
  expect(field().value).toBe("Haifa");
  await write("Par");
  expect(lines()).toEqual(["Loading..."]);
  await settle();
  expect(lines()).toEqual(["Paris, France", "France", "Paris, TX"]);
  expect(fetchSuggestions.mock.calls).toEqual([[{ input: "Par", includedPrimaryTypes: ["geocode"] }]]);
  expect(onInput.mock.calls).toEqual([[{ value: "Par" }]]);
  for (let presses = 0; presses < 4; presses += 1) press("ArrowDown");
  press("ArrowUp");
  press("ArrowUp");
  expect(press("Enter")).toBe(true);
  await settle();
  expect([field().value, lines()]).toEqual(["Paris, France", []]);
  const place = { address_components: [{ long_name: "France", short_name: "FR", types: ["country"] }, { long_name: "", short_name: "", types: [] }] };
  expect(onGoogleLocation.mock.calls).toEqual([[{ rawJson: JSON.stringify({ input: "Paris, France", place }) }]]);
});

it("gives null when Google does not give the place, chosen by the mouse", async () => {
  google(() => Promise.reject(new Error("no")));
  const onGoogleLocation = vi.fn();
  mount(() => <InputLocation onGoogleLocation={onGoogleLocation} />);
  await write("Par");
  await settle();
  get("li", HTMLLIElement).dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  await settle();
  expect(onGoogleLocation.mock.calls).toEqual([[{ rawJson: null }]]);
});

it("closes the list by Escape, an empty text and leaving the field; ArrowDown asks again", async () => {
  google();
  mount(() => <InputLocation />);
  await write("Par");
  await settle();
  press("Escape");
  expect(lines()).toEqual([]);
  expect(press("ArrowDown")).toBe(true);
  await settle();
  expect(lines()).toHaveLength(3);
  await write(" ");
  expect(lines()).toEqual([]);
  expect(press("ArrowDown")).toBe(false);
  await write("Par");
  await settle();
  field().dispatchEvent(new FocusEvent("blur"));
  expect(lines()).toHaveLength(3);
  await vi.waitFor(() => {
    flush();
    expect(lines()).toEqual([]);
  });
});

it("asks once the typing pauses, and shows the suggestions for the newest text only", async () => {
  const answers: ((value: { suggestions: object[] }) => void)[] = [];
  const fetchSuggestions = google();
  fetchSuggestions.mockImplementation(() => new Promise((resolve) => answers.push(resolve)));
  const answer = (at: number, text: string): void => answers[at]?.({ suggestions: [{ placePrediction: { placeId: text, text: { text }, secondaryText: {} } }] });
  mount(() => <InputLocation />);
  await write("P");
  await write("Par");
  await settle();
  await write("Paris");
  await settle();
  expect(fetchSuggestions).toHaveBeenCalledTimes(2);
  answer(1, "late text");
  await settle();
  expect(lines()).toEqual(["late text"]);
  answer(0, "early text");
  await settle();
  expect(lines()).toEqual(["late text"]);
});

it.each([
  [{ input: null }, ""],
  [{}, "undefined"],
])("shows the saved place %j as %j", (saved, text) => {
  mount(() => <InputLocation locationAsString={JSON.stringify(saved)} />);
  expect(field().value).toBe(text);
});

it("is a plain field where Google's script did not load, and passes its focus on", async () => {
  mount(() => <InputLocation testId="place" />);
  await write("Par");
  await settle();
  expect([field().value, lines()]).toEqual(["Par", []]);
  get('[data-component="InputLocation"]', HTMLElement).focus();
  expect(document.activeElement).toBe(field());
});
