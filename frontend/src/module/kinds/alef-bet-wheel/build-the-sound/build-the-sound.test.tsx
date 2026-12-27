import { flush } from "solid-js";
import { expect, it } from "vitest";
import { attempts, has, maxPoints, played, points, press, show, text, turnTo, useGames, type ShowOptions } from "../testing";
import type { BuildTheSound } from "./state";

useGames();

const GA = { letter: "Gimel", vowel: "Kamatz" } as const;
const DAY = { letter: "Dalet", vowel: "Tsere" } as const;

function open(options: ShowOptions = {}): BuildTheSound {
  const shown = show("BuildTheSound", options);
  if (shown.mode !== "BuildTheSound") throw new Error(shown.mode);
  return shown.game;
}

it("gives two points for the first try, one for the second and none after it", () => {
  const { wheel } = open({ sounds: [GA, DAY, GA] });
  turnTo(wheel, GA);
  press("Check");
  expect(text()).toContain("Great! +2");
  expect(played.slice(-2)).toEqual(["right", "kamatz-patach/gimel.mp3"]);
  press("Next sound");
  press("Check");
  expect(text()).toContain("Not yet. The wheel shows \u05d2\u05b8");
  expect(played.slice(-2)).toEqual(["wrong", "tsere/dalet.mp3"]);
  turnTo(wheel, DAY);
  expect(text()).not.toContain("Not yet");
  press("Check");
  expect(text()).toContain("Great! +1");
  press("Next sound");
  for (const _try of [1, 2]) press("Check");
  turnTo(wheel, GA);
  press("Check");
  expect(points).toEqual([2, 3, 3]);
  // The report is there before the student asks for the score.
  const ga = { label: "\u05d2\u05b8 · ga", max_points: 2 };
  expect(attempts).toEqual([[{ ...ga, points: 2, mistakes: 0 }, { label: "\u05d3\u05b5 · day", max_points: 2, points: 1, mistakes: 1 }, { ...ga, points: 0, mistakes: 2 }]]);
  press("See my score");
  expect(text()).toContain("You got 3 of 6 points.");
  expect([text().includes("Well done!"), has("Done")]).toEqual([true, false]);
  press("Play again");
  expect(points.at(-1)).toBe(0);
  expect([maxPoints, attempts.length]).toEqual([[6, 6], 1]);
  expect(has("Check")).toBe(true);
});

it("takes patach for kamatz, but not segol for tsere", () => {
  const { wheel } = open({ sounds: [GA, DAY] });
  turnTo(wheel, { ...GA, vowel: "Patach" });
  press("Check");
  press("Next sound");
  turnTo(wheel, { ...DAY, vowel: "Segol" });
  press("Check");
  expect(text()).toContain("Not yet");
});

it("shows the answer after the last try", () => {
  const { wheel } = open({ sounds: [GA], settings: { tries: 2 } });
  press("Check");
  press("Check");
  flush();
  expect(text()).toContain("The wheel shows it now");
  expect([wheel.turning.ring.get(), has("Check"), has("See my score")]).toEqual([3, false, true]);
  expect(points).toEqual([]);
  expect(attempts[0]).toMatchObject([{ points: 0, mistakes: 2 }]);
});

it("deals as many sounds as the teacher wants, none of them on the wheel already", () => {
  const { targets, wheel } = open({ letters: ["Bet"], vowels: ["Kamatz", "Chirik"], settings: { rounds: 5 } });
  expect(targets.get()).toHaveLength(5);
  for (const [place, target] of targets.get().entries()) {
    if (place > 0) expect(target.vowel).not.toBe(targets.get()[place - 1]?.vowel);
    press("Check");
    expect(text()).toContain("Not yet");
    turnTo(wheel, target);
    press("Check");
    press(place === 4 ? "See my score" : "Next sound");
  }
});

it("puts the sounds of the list on a wheel with fewer letters", () => {
  const { wheel } = open({ letters: ["Bet"], vowels: ["Chirik"], sounds: [DAY] });
  expect([new Set(wheel.letters), new Set(wheel.vowels)]).toEqual([new Set(["Bet", "Dalet"]), new Set(["Tsere", "Chirik"])]);
});
