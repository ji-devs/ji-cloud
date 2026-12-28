import { flush } from "solid-js";
import { expect, it } from "vitest";
import { key, played, press, show, text, useGames } from "../testing";

useGames();

const verb = (): string => text("shoreshWheel.verb");
const disabled = (): string[] => [...document.querySelectorAll<HTMLButtonElement>("button[aria-pressed]:disabled")].map(({ textContent }) => textContent);

it("shows the verb of the wheel with its meaning, as it turns", () => {
  show("ExploreVerbs");
  expect(verb()).toBe("אֲנִי כָּתַבְתִּי".normalize("NFC"));
  expect(text()).toContain("Pa'al · past · I");
  for (let turn = 0; turn < 3; turn += 1) press("Next person");
  expect(text()).toContain("he wrote");
  expect(verb()).toContain("הוּא");
  key("ArrowDown");
  expect(text()).toContain("he writes");
  key("ArrowUp");
  key("ArrowUp");
  expect(text()).toContain("The action noun is the same for every person.");
  expect(played).toEqual([]);
});

it("changes the root and the binyan, and offers only the ones a root is used in", () => {
  show("ExploreVerbs");
  press("הִפְעִילHif'il");
  expect(text()).toContain("I dictated");
  const select = document.querySelector("select");
  if (select === null) throw new Error("no roots");
  select.value = "דבר";
  select.dispatchEvent(new Event("change", { bubbles: true }));
  flush();
  // Not used in Hif'il, so it goes to its first one.
  expect(text()).toContain("Pi'el · past · I");
  expect(disabled()).toHaveLength(5);
});

it("spins to another root and verb", () => {
  show("ExploreVerbs");
  const before = verb();
  press("Spin!");
  expect(verb()).not.toBe(before);
  expect(verb()).not.toBe("—");
  expect(document.querySelector("select")?.value).not.toBe("כתב");
});

it("has only what the teacher chose, and no English when that is off", () => {
  show("ExploreVerbs", { roots: ["כתב", "למד"], binyanim: ["Paal", "Nifal"], tenses: ["Past", "Command"], settings: { show_english: false } });
  expect(document.querySelectorAll("option")).toHaveLength(2);
  expect(document.querySelectorAll("button[aria-pressed]")).toHaveLength(2);
  for (const english of ["wrote", "write", "Pa'al", "past"]) expect(text()).not.toContain(english);
  key("ArrowDown");
  expect(verb()).toBe("—");
  expect(text()).toContain("Pick אַתָּה");
});

it("does not turn behind the instructions", () => {
  show("ExploreVerbs", { env: { isLive: () => false } });
  const before = verb();
  for (const name of ["Spin!", "Next person", "נִפְעַלNif'al"]) press(name);
  expect(verb()).toBe(before);
});

it("leaves the arrow keys of the list of roots to the list", () => {
  const shown = show("ExploreVerbs");
  if (shown.mode !== "ExploreVerbs") throw new Error("another game");
  const event = new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true });
  document.querySelector("select")?.dispatchEvent(event);
  flush();
  expect([event.defaultPrevented, shown.game.wheel.turning.star.get()]).toEqual([false, 0]);
});
