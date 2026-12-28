import { flush } from "solid-js";
import { expect, it } from "vitest";
import type { WheelLetter } from "../../../../contract/index";
import { LETTERS } from "../../../groups/wheel/alef-bet/letters";
import { standOn } from "../../../groups/wheel/alef-bet/wheel-state";
import { WHEEL_LETTERS } from "../../../../lib/module-body/alef-bet-wheel";
import { firstWordOf } from "../verbs/conjugate";
import { verbOf } from "../common/verb-check";
import { attempts, has, maxPoints, played, points, press, show, text, turnTo, useGames, type ShowOptions } from "../testing";
import type { BuildTheShoresh } from "./state";

useGames();

function open(options: ShowOptions = {}): BuildTheShoresh {
  const shown = show("BuildTheShoresh", options);
  if (shown.mode !== "BuildTheShoresh") throw new Error("another game");
  return shown.game;
}
function add(game: BuildTheShoresh, letter: WheelLetter): void {
  standOn(game.letters, { letter, vowel: null });
  flush();
  press("Add letter");
}
const letterFor = (text: string): WheelLetter => WHEEL_LETTERS.find((letter) => LETTERS[letter].text.startsWith(text)) ?? "Alef";
const question = (game: BuildTheShoresh) => {
  const now = game.round.get();
  if (now === undefined) throw new Error("the game is over");
  return now.question;
};
function build(game: BuildTheShoresh): void {
  for (const letter of question(game).root.letters) add(game, letterFor(letter));
}

it("shows the verb, and fills the places with its root letters", () => {
  const game = open({ roots: ["כתב"] });
  expect(text("shoreshWheel.word")).toBe(firstWordOf(verbOf(question(game))));
  add(game, "Gimel");
  expect(text()).toContain("That is ג (gimel). Look for another letter!");
  press("Next letter");
  expect(text()).not.toContain("gimel");
  // With or without its dot.
  add(game, "Chaf");
  expect(text()).toContain("Yes! כ (chaf) +1. Now the next letter.");
  add(game, "Tav");
  add(game, "Vet");
  expect(text()).toContain("You built the shoresh כ.ת.ב, “write”!");
  expect([has("Add letter"), has("Next letter"), points]).toEqual([false, false, [1, 2, 3]]);
  expect(played).toEqual(["wrong", "letter/dalet.mp3", "name/chaf.mp3", "name/tav.mp3", "name/vet.mp3", "right"]);
});

it("goes on to the verb on the Shoresh wheel, then to the letters of the next one", () => {
  const game = open({ settings: { rounds: 2 } });
  add(game, letterFor(question(game).root.letters.charAt(0)) === "Gimel" ? "Dalet" : "Gimel");
  build(game);
  press("Turn to the Shoresh wheel");
  expect(text()).toContain("Now make the verb");
  press("Check");
  expect(text()).toContain("Not yet.");
  turnTo(game.check.wheel, question(game));
  press("Check");
  expect(points.at(-1)).toBe(4);
  press("Next verb");
  expect(has("Add letter")).toBe(true);
  build(game);
  press("Turn to the Shoresh wheel");
  turnTo(game.check.wheel, question(game));
  press("Check");
  press("See my score");
  expect(text()).toContain("You got 9 of 10 points.");
  expect(maxPoints).toEqual([10]);
  expect(attempts).toMatchObject([[{ points: 4, max_points: 5, mistakes: 2 }, { points: 5, max_points: 5, mistakes: 0 }]]);
  press("Play again");
  expect([has("Add letter"), points.at(-1)]).toEqual([true, 0]);
});

it("asks in Hebrew when the English is off, for exactly that person", () => {
  const game = open({ roots: ["סגר"], tenses: ["Past"], settings: { show_english: false } });
  expect(text()).not.toContain("close");
  build(game);
  press("Turn to the Shoresh wheel");
  expect(text("shoreshWheel.asked")).toMatch(/ · עָבָר$/);
  expect(text()).not.toContain("closed");
});

it("does nothing behind the instructions", () => {
  open({ env: { isLive: () => false } });
  for (const name of ["Add letter", "Hear it", "Next letter"]) press(name);
  expect([played, points]).toEqual([[], []]);
});
