import { describe, expect, it } from "vitest";
import type { WheelWord } from "../../../../contract/index";
import { defaultAlefBetWheelPlaySettings } from "../../../../lib/module-body/alef-bet-wheel";
import { createRandom } from "../../../../lib/random";
import { starterGroups, starterWords } from "../common/balloon-bank";
import type { GameContent } from "../common/content";
import { englishOf } from "../../../groups/wheel/alef-bet/letters";
import { startOfWord } from "../common/split-word";
import { createDealer, type BalloonMode, type Round } from "./deal";

function dealer(mode: BalloonMode, { settings, ...content }: Partial<Omit<GameContent, "play_settings">> & { readonly settings?: Partial<GameContent["play_settings"]> } = {}) {
  let seed = 7;
  const next = (): number => (seed = (seed * 16_807) % 2_147_483_647) / 2_147_483_647;
  return createDealer(mode, { mode, letters: [], vowels: [], sounds: [], words: [], ...content, play_settings: { ...defaultAlefBetWheelPlaySettings(), ...settings } }, createRandom(next));
}
const right = ({ items }: Round) => items.filter(({ isRight }) => isRight);
const wrong = ({ items }: Round) => items.filter(({ isRight }) => !isRight);
function own(text: string, image: WheelWord["image"] = null): WheelWord {
  const split = startOfWord(text);
  return { id: text, text, meaning: "", parts: split.ok ? split.parts : [], image, audio: null };
}

it("knows the start of every starter word, and has sounds to pick from", () => {
  expect(starterWords(false).length).toBe(52);
  expect(starterGroups(false).map(([first]) => englishOf(first.sound))).toEqual(["sha", "she", "ba", "ma", "ga", "ya", "da", "cha"]);
  expect(starterGroups(true).map(([first]) => englishOf(first.sound))).toEqual(["she", "ba", "ma", "ga"]);
});

describe("Letter balloons", () => {
  it("has four of eight balloons with the letter", () => {
    const rounds = dealer("LetterBalloons", { settings: { rounds: 3 } }).deal();
    expect(rounds).toHaveLength(3);
    for (const round of rounds) {
      expect([right(round).length, round.items.length]).toEqual([4, 8]);
      expect(wrong(round).every(({ sound }) => sound.letter !== round.target.letter)).toBe(true);
    }
  });

  it("plays each letter of the teacher's once, with look-alikes only when wanted", () => {
    const sounds = [{ letter: "Bet", vowel: null } as const];
    const alike = (tricky: boolean): number =>
      dealer("LetterBalloons", { sounds, settings: { tricky, rounds: 9 } }).deal().flatMap(wrong).filter(({ sound }) => ["Vet", "Kaf", "Chaf"].includes(sound.letter)).length;
    expect([alike(true), alike(false)]).toEqual([2, 0]);
    expect(dealer("LetterBalloons", { sounds }).deal()).toHaveLength(1);
  });

  it("has wrong letters for a wheel with one letter, and never a tav for a tav", () => {
    const [round] = dealer("LetterBalloons", { letters: ["Tav"] }).deal();
    expect(round?.items).toHaveLength(8);
    expect(round === undefined ? [] : wrong(round).filter(({ sound }) => sound.letter === "TavNoDagesh")).toEqual([]);
  });
});

describe.each(["WordBalloons", "PictureBalloons"] as const)("%s", (mode) => {
  it("has right ones that start with the sound, and wrong ones that do not", () => {
    for (const round of dealer(mode).deal()) {
      expect(right(round).length).toBeGreaterThanOrEqual(3);
      expect(round.items).toHaveLength(8);
      expect(right(round).every(({ sound }) => englishOf(sound) === englishOf(round.target))).toBe(true);
      expect(wrong(round).some(({ sound }) => englishOf(sound) === englishOf(round.target))).toBe(false);
      expect(new Set(round.items.map(({ text }) => text)).size).toBe(8);
      if (mode === "PictureBalloons") expect(round.items.every(({ picture }) => picture !== null)).toBe(true);
    }
  });

  it("keeps to the letters and vowels on the wheel, and says a patach on a star that has only that", () => {
    const { deal, needed } = dealer(mode, { letters: ["Bet"], vowels: ["Patach"] });
    expect(needed).toEqual([]);
    for (const { target } of deal()) expect(target).toEqual({ letter: "Bet", vowel: "Patach" });
  });

  it("puts sounds on a wheel that no starter word fits", () => {
    const { deal, needed } = dealer(mode, { letters: ["Tet"] });
    expect(needed.length).toBeGreaterThan(0);
    expect(deal().every(({ target }) => needed.some(({ letter }) => letter === target.letter))).toBe(true);
  });
});

it("finds every word of the teacher's once, four at most in a round", () => {
  const words = ["דָּג", "דַּף", "דָּבָר", "דָּם", "דַּל", "סוּס", "סַבָּא"].map((text) => own(text));
  const { deal, needed } = dealer("WordBalloons", { words, settings: { rounds: 1 } });
  const rounds = deal();
  expect(rounds.map((round) => right(round).length).sort()).toEqual([1, 1, 4]);
  expect(rounds.flatMap(right).map(({ text }) => text).sort()).toEqual(words.map(({ text }) => text).filter((text) => text !== "סוּס").sort());
  expect(needed.map(({ letter }) => letter)).toEqual(["Dalet", "Samech"]);
  // Without a picture they are not for the picture balloons.
  expect(dealer("PictureBalloons", { words }).needed).toEqual([]);
});
