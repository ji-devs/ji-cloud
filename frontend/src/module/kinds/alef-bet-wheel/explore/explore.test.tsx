import { expect, it } from "vitest";
import { key, played, press, show, useGames } from "../testing";

useGames();

const made = (): string[] => [...document.querySelectorAll("li")].map((item) => item.textContent);

it("starts on the first sound, silent, and says what to do", () => {
  show("Explore");
  expect(document.querySelectorAll("svg text")).toHaveLength(29);
  expect(document.body.textContent).toContain("Spin, drag or tap the wheel");
  expect(document.body.textContent).toContain("\u05d0\u05b8");
  expect(played).toEqual([]);
});

it("plays and lists each sound the wheel stops at, the last one first", () => {
  show("Explore");
  press("Next letter");
  expect(key("ArrowDown").defaultPrevented).toBe(true);
  key("ArrowDown");
  expect(played).toEqual(["kamatz-patach/bet.mp3", "kamatz-patach/bet.mp3", "tsere/bet.mp3"]);
  expect(made()).toEqual(["\u05d1\u05bc\u05b5bay", "\u05d1\u05bc\u05b7ba", "\u05d1\u05bc\u05b8ba"]);
  press("Hear it");
  expect([played.length, made().length]).toEqual([4, 3]);
  press("Previous letter");
  expect(played.at(-1)).toBe("tsere/alef.mp3");
  expect(key("a").defaultPrevented).toBe(false);
});

it("spins to another sound, and keeps the last eight", () => {
  show("Explore");
  press("Spin!");
  expect(played).toHaveLength(1);
  for (let turn = 0; turn < 10; turn += 1) press("Next letter");
  expect(made()).toHaveLength(8);
});

it("leaves the English and the sounds out when the teacher did", () => {
  show("Explore", { letters: ["Dalet"], vowels: ["Segol"], settings: { show_english: false, play_sounds: false } });
  press("Next letter");
  expect(made()).toEqual(["\u05d3\u05b6"]);
  expect(played).toEqual([]);
  // The ring and the sound in the middle, without the English under it.
  expect(document.querySelectorAll("svg text")).toHaveLength(13);
  press("Hear it");
  expect(played).toEqual(["segol/dalet.mp3"]);
});

it("does not turn behind the instructions", () => {
  show("Explore", { env: { isLive: () => false } });
  for (const name of ["Spin!", "Next letter", "Hear it"]) press(name);
  // The JIG player must not take the key either.
  expect(key("ArrowLeft").defaultPrevented).toBe(true);
  expect([made(), played]).toEqual([[], []]);
});
