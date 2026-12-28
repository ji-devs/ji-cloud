import { expect, it, vi } from "vitest";
import { conjugate } from "../verbs/conjugate";
import { placeNow } from "../wheel/state";
import { attempts, has, played, points, press, show, text, turnTo, useGames, type ShowOptions } from "../testing";
import type { MakeTheVerb } from "./state";

useGames();

function open(options: ShowOptions = {}): MakeTheVerb {
  const shown = show("MakeTheVerb", options);
  if (shown.mode !== "MakeTheVerb") throw new Error("another game");
  return shown.game;
}
const wanted = ({ check }: MakeTheVerb) => check.asked.get().question;
function answer(game: MakeTheVerb): void {
  turnTo(game.check.wheel, wanted(game));
  press("Check");
}

it("asks for a verb in English, and never stands on the answer", () => {
  const game = open();
  const { root, binyan, person, tense } = wanted(game);
  expect(text("shoreshWheel.asked")).toBe(conjugate(root, binyan, person, tense).english);
  expect(text()).toContain(`to ${root.english}`);
  const place = placeNow(game.check.wheel);
  expect(conjugate(root, binyan, place.person, place.tense).english).not.toBe(text("shoreshWheel.asked"));
});

it("gives two points, then one, then none, and ends with the score", () => {
  const onDone = vi.fn();
  const game = open({ settings: { rounds: 3 }, env: { onDone } });
  answer(game);
  expect(text()).toContain("Great! +2. The pink letters are your root.");
  press("Next verb");
  for (const misses of [1, 2]) {
    for (let miss = 0; miss < misses; miss += 1) press("Check");
    expect(text()).toContain("Not yet.");
    answer(game);
    press(misses === 1 ? "Next verb" : "See my score");
  }
  expect(points).toEqual([2, 3]);
  expect(attempts).toMatchObject([[{ points: 2, mistakes: 0 }, { points: 1, mistakes: 1 }, { points: 0, mistakes: 2 }]]);
  expect(played).toEqual(["right", "wrong", "right", "wrong", "wrong", "right"]);
  expect(text()).toContain("You got 3 of 6 points.");
  press("Done");
  expect(onDone).toHaveBeenCalledOnce();
  press("Play again");
  expect([points.at(-1), has("Check")]).toEqual([0, true]);
});

it("takes every Hebrew verb with the English that was asked for", () => {
  const game = open({ roots: ["סגר"], tenses: ["Past"], settings: { rounds: 10 } });
  while (wanted(game).person !== 8) {
    answer(game);
    press("Next verb");
  }
  expect(text("shoreshWheel.asked")).toBe("they closed");
  // "They", all women.
  turnTo(game.check.wheel, { person: 9, tense: "Past" });
  press("Check");
  expect(text()).toContain("Great!");
  expect(text("shoreshWheel.verb")).toContain("הֵן");
  // The report has the verb that was made.
  expect(game.results.at(-1)?.label).toMatch(/^הֵן .* · they closed$/);
});

it("says what the wheel shows, or why there is no verb, until it turns", () => {
  const game = open({ roots: ["כתב"], tenses: ["Past", "Command"] });
  turnTo(game.check.wheel, { person: 0, tense: "Command" });
  press("Check");
  expect(text()).toContain("Not yet. Pick אַתָּה");
  press("Next person");
  expect(text()).not.toContain("Not yet");
  expect(text()).toContain("person ending");
});

it("shows the answer after the last try", () => {
  const game = open({ settings: { tries: 2 } });
  press("Check");
  press("Check");
  expect(text()).toContain("The wheel shows it now.");
  expect(placeNow(game.check.wheel)).toEqual({ person: wanted(game).person, tense: wanted(game).tense });
  expect([has("Check"), has("Next person"), points]).toEqual([false, false, []]);
  press("Next verb");
  expect(has("Check")).toBe(true);
});
