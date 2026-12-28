import { flush } from "solid-js";
import { expect, it, vi } from "vitest";
import type { WheelWord } from "../../../../contract/index";
import { createRandom } from "../../../../lib/random";
import { splitWord } from "../common/split-word";
import { drawStarterWords } from "../common/word-bank";
import { attempts, has, key, maxPoints, played, points, press, show, text, turnTo, useGames, type ShowOptions } from "../testing";
import { slideTo, letGo, soundsIn, type WordBuilder } from "./state";

useGames();

const ID = "00000000-0000-4000-8000-0000000000a0";
function word(written: string, change: Partial<WheelWord> = {}): WheelWord {
  const split = splitWord(written);
  return { id: ID, text: written, meaning: "a word", parts: split.ok ? split.parts : [], image: null, audio: null, ...change };
}
function open(options: ShowOptions = {}): WordBuilder {
  const shown = show("WordBuilder", options);
  if (shown.mode !== "WordBuilder") throw new Error(shown.mode);
  return shown.game;
}
const DA = { letter: "Dalet", vowel: "Kamatz" } as const;

it("builds the sounds one by one, blends them and reads the word", () => {
  const game = open({ words: [word("דָּג", { audio: { id: ID, lib: "User" } })] });
  expect(text()).toContain("Word 1 of 1");
  turnTo(game.wheel, DA);
  press("Check");
  expect(text()).toContain("da ✓");
  expect(text()).toContain("no vowel");
  // Only the letter counts, and the star is out of use.
  const star = game.wheel.turning.star.get();
  key("ArrowDown");
  expect(game.wheel.turning.star.get()).toBe(star);
  turnTo(game.wheel, { letter: "Gimel", vowel: "Chirik" });
  expect(played.at(-1)).toBe("letter/gimel.mp3");
  press("Check");
  expect(text()).toContain("Blend the sounds");
  played.length = 0;
  slideTo(game, 0.2);
  slideTo(game, 0.6);
  letGo(game);
  flush();
  expect([game.blended.get(), played]).toEqual([0, ["kamatz-patach/dalet.mp3", "letter/gimel.mp3"]]);
  expect(text()).toContain("Slide it all the way!");
  slideTo(game, 1);
  flush();
  expect(text()).toContain("dag · a word");
  // The last sound once, then the recording of the word.
  expect(played.slice(2)).toEqual(["letter/gimel.mp3", "right", "other"]);
  expect([points, maxPoints]).toEqual([[1, 2, 3], [3]]);
  expect(attempts).toEqual([[{ label: "דָּג · a word", points: 3, max_points: 3, mistakes: 0 }]]);
  press("See my score");
  expect(text()).toContain("You got 3 of 3 points.");
});

it("helps more with each miss, and gives no point for a sound it showed", () => {
  const game = open({ words: [word("דָּג")] });
  turnTo(game.wheel, { letter: "Bet", vowel: "Chirik" });
  press("Check");
  expect(text()).toContain("Listen again and try.");
  press("Check");
  expect(text()).toContain("Now find the vowel.");
  expect([game.wheel.turning.ring.get(), game.wheel.turning.star.get()]).toEqual([4, 4]);
  press("Check");
  expect(text()).toContain("Here is the sound.");
  press("Check");
  expect(text()).toContain("da ✓");
  expect(points).toEqual([]);
  turnTo(game.wheel, { letter: "Gimel", vowel: "Chirik" });
  press("Check");
  slideTo(game, 1);
  expect(attempts).toEqual([[{ label: "דָּג · a word", points: 2, max_points: 3, mistakes: 3 }]]);
});

it("passes silent letters by", () => {
  const game = open({ words: [word("רֹאשׁ")] });
  turnTo(game.wheel, { letter: "Resh", vowel: "Cholam" });
  press("Check");
  expect(text()).toContain("silent");
  turnTo(game.wheel, { letter: "Shin", vowel: "Kamatz" });
  press("Check");
  expect(game.now.get()?.step).toBe("Blend");
});

it("has a button in place of the slider, which blends by itself", () => {
  vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance", "setTimeout", "clearTimeout"] });
  const game = open({ words: [word("דָּג")], settings: { blend_slider: false } });
  for (const sound of [DA, { letter: "Gimel", vowel: "Kamatz" } as const]) {
    turnTo(game.wheel, sound);
    press("Check");
  }
  expect(has("Blend the sounds")).toBe(false);
  played.length = 0;
  press("Read it!");
  vi.advanceTimersByTime(2_000);
  flush();
  expect(played).toEqual(["kamatz-patach/dalet.mp3", "letter/gimel.mp3", "right"]);
  expect(text()).toContain("You read it!");
});

it("ends a starter word with its recording, which can be heard again", () => {
  const game = open({ settings: { rounds: 1 } });
  const [starter] = game.words.get();
  for (const sound of starter === undefined ? [] : soundsIn(starter)) {
    turnTo(game.wheel, { letter: sound.letter, vowel: sound.vowel ?? "Kamatz" });
    press("Check");
  }
  slideTo(game, 1);
  flush();
  expect(played.at(-1)).toMatch(/^word\/(dag|yad|gal|bat)\.mp3$/);
  played.length = 0;
  press("Hear the word");
  expect(played).toHaveLength(1);
});

it("draws starter words of every stage, the easy ones first", () => {
  const draw = (count: number) => drawStarterWords(count, createRandom(() => 0.5));
  expect(draw(5).map(({ stage }) => stage)).toEqual([1, 1, 2, 2, 3]);
  expect([draw(1).length, draw(20).length]).toEqual([1, 12]);
  for (const each of draw(12)) expect(soundsIn(each)).toHaveLength(each.stage === 3 ? 3 : 2);
  open({ settings: { rounds: 4 } });
  expect(text()).toContain("Easy 2-letter words");
});
