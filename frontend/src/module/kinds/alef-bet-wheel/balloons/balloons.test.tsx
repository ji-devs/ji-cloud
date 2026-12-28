import { flush } from "solid-js";
import { expect, it, vi } from "vitest";
import type { AlefBetWheelMode } from "../../../../contract/index";
import type { Game } from "../game/state";
import { attempts, has, maxPoints, played, points, press, show, text, useGames, type ShowOptions } from "../testing";
import type { Balloon, Balloons } from "./state";

useGames();

const wait = (seconds: number): void => {
  vi.advanceTimersByTime(seconds * 1_000);
  flush();
};
const one = (selector: string): string => document.querySelector(selector)?.textContent ?? "";
const count = (): string => one('[data-testid="alefBetWheel.count"]');

function balloonsOf({ game }: Game): Balloons {
  if (!("balloons" in game)) throw new Error("no balloon game");
  return game;
}
/** Balloons that stay where they are, unless `floats`. */
function open(mode: AlefBetWheelMode, options?: ShowOptions, floats = false): Balloons {
  if (floats) vi.stubGlobal("matchMedia", () => ({ matches: false }));
  const game = balloonsOf(show(mode, options));
  press("Start");
  if (floats) wait(3);
  return game;
}
const up = (game: Balloons, isRight: boolean): readonly Balloon[] => game.balloons.get().filter(({ item, state }) => item.isRight === isRight && state.get() === "Up");
function tapOne(game: Balloons, isRight: boolean): void {
  const [balloon] = up(game, isRight);
  if (balloon === undefined) throw new Error("no balloon");
  const place = game.balloons.get().filter(({ state }) => state.get() === "Up").indexOf(balloon);
  [...document.querySelectorAll<HTMLButtonElement>("button[data-shake]")][place]?.click();
  flush();
}

it("counts the right letters, shakes a wrong one, and goes on to the next round", () => {
  const game = open("LetterBalloons", { settings: { rounds: 2 } });
  expect(count()).toBe("0 / 4");
  // The wheel says the letter once it stands on it.
  expect(played).toHaveLength(1);
  expect(played[0]).toMatch(/^(letter|name)\//);
  tapOne(game, false);
  expect([played.at(-2), text().includes("that letter is"), count()]).toEqual(["wrong", true, "0 / 4"]);
  expect(played.at(-1)).toMatch(/^name\//);
  expect(document.querySelectorAll('[data-shake="odd"]')).toHaveLength(1);
  for (let popped = 0; popped < 4; popped += 1) tapOne(game, true);
  expect([count(), points]).toEqual(["4 / 4", [0, 1, 2, 3, 4]]);
  wait(1);
  expect(text()).toContain("Round 1 done!");
  expect(text()).toContain("You popped 4 of 4. Ready for round 2?");
  press("Spin again");
  tapOne(game, true);
  // Without motion a button ends the round.
  press("Finish round");
  expect(text()).toContain("You popped 5 of 8 balloons.");
  expect(attempts).toMatchObject([[{ points: 4, max_points: 4, mistakes: 1 }, { points: 1, max_points: 4, mistakes: 0 }]]);
  expect(new Set(maxPoints)).toEqual(new Set([8]));
  press("Play again");
  expect([count(), points.at(-1)]).toEqual(["0 / 4", 0]);
});

it("says the name of a letter without a sound", () => {
  open("LetterBalloons", { sounds: [{ letter: "Alef", vowel: null }] });
  press("Hear it");
  expect(played).toEqual(["name/alef.mp3", "name/alef.mp3"]);
});

it("lets the balloons float away past the line", () => {
  const game = open("WordBalloons", { settings: { rounds: 1 } }, true);
  expect(has("Finish round")).toBe(false);
  const [first] = game.balloons.get();
  const from = first?.y.get() ?? 0;
  wait(1);
  expect(from - (first?.y.get() ?? 0)).toBeGreaterThan(75);
  wait(25);
  expect(game.missed.get()).toBeGreaterThan(2);
  expect(text()).toContain("You popped 0 of");
});

it.each([
  ["Slow", 60],
  ["Fast", 120],
] as const)("floats at the speed the teacher chose: %s", (balloon_speed, pixels) => {
  const game = open("LetterBalloons", { settings: { balloon_speed } }, true);
  const [first] = game.balloons.get();
  const from = first?.y.get() ?? 0;
  wait(1);
  expect(Math.abs(from - (first?.y.get() ?? 0) - pixels)).toBeLessThan(5);
});

it("gives new pictures until the time is up, and waits while the student cannot play", () => {
  let isLive = true;
  const game = open("PictureBalloons", { settings: { time_limit: 60 }, env: { isLive: () => isLive } });
  expect(count()).toBe("1:00");
  wait(10);
  expect(count()).toBe("0:50");
  isLive = false;
  wait(30);
  expect(count()).toBe("0:50");
  isLive = true;
  const before = game.place.get();
  while (up(game, true).length > 0) tapOne(game, true);
  wait(1);
  expect(game.place.get()).toBe(before + 1);
  // More rounds than there are sounds: they start again.
  for (let round = 0; round < 6; round += 1) press("Finish round");
  expect(count()).not.toBe("");
  wait(60);
  expect(text()).toContain("You popped");
  // The rounds that came by, and what there was to pop in them.
  const [attempt] = attempts;
  expect(attempt?.[0]).toMatchObject({ mistakes: 0 });
  expect([attempt?.reduce((sum, item) => sum + item.points, 0), attempt?.reduce((sum, item) => sum + item.max_points, 0)]).toEqual([game.points.get(), game.points.get() + game.missed.get()]);
  expect(maxPoints.at(-1)).toBe(game.points.get() + game.missed.get());
  expect(has("Play again")).toBe(true);
});

it("plays a teacher's recording of a word, unless that is off", () => {
  const words = [{ id: "a", text: "דָּג", meaning: "fish", parts: [{ text: "דָּ", sound: { letter: "Dalet", vowel: "Kamatz" } as const }], image: null, audio: { id: "00000000-0000-4000-8000-000000000001", lib: "User" as const } }];
  tapOne(open("WordBalloons", { words }), true);
  expect(played.slice(-2)).toEqual(["right", "other"]);
  expect(text()).toContain("fish · +1");
});

it("does not play the recording when the teacher turned that off, and hides the English", () => {
  const words = [{ id: "a", text: "דָּג", meaning: "", parts: [{ text: "דָּ", sound: { letter: "Dalet", vowel: "Kamatz" } as const }], image: null, audio: { id: "00000000-0000-4000-8000-000000000001", lib: "User" as const } }];
  tapOne(open("WordBalloons", { words, settings: { play_words: false, play_sounds: false, show_english: false } }), true);
  expect(played).toEqual(["right"]);
  expect(text()).not.toContain("da");
});
