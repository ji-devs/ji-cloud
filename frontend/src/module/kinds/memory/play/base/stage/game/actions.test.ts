import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { audioMixer, type AudioHandle, type AudioPath, type PlayOutcome } from "../../../../../../../lib/audio";
import { FLIPPED_AUDIO_EFFECT } from "../../../../../../groups/cards/play/card/card-dom";
import type { Base } from "../../state";
import { game } from "../../testing";
import { cardClick, evaluate, MISMATCH_DELAY_MS } from "./actions";

vi.mock(import("../../../../../../../lib/audio"), { spy: true });

const AUDIO = { id: "00000000-0000-4000-8000-0000000000a1", lib: "User" } as const;

/** Every sound in order, with "drop" when it is stopped. `end` ends the newest one. */
let sounds: string[] = [];
let ends: ((outcome: PlayOutcome) => void)[] = [];
const name = ({ url }: AudioPath): string => (url.includes(AUDIO.id) ? "card" : url.includes(FLIPPED_AUDIO_EFFECT) ? "flip" : (/feedback-(\w+)/.exec(url)?.[1] ?? url));
const handleFor = (path: AudioPath): AudioHandle => {
  sounds.push(name(path));
  return { id: name(path), play: vi.fn(), pause: vi.fn(), drop: () => sounds.push(`drop ${name(path)}`) };
};
const end = async (outcome: PlayOutcome = "ended"): Promise<void> => {
  ends.pop()?.(outcome);
  await settle();
};
const settle = async (): Promise<void> => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

beforeEach(() => {
  sounds = [];
  ends = [];
  vi.useFakeTimers();
  vi.mocked(audioMixer.play).mockImplementation(handleFor);
  vi.mocked(audioMixer.playOnEnded).mockImplementation((path, _isLoop, onEnded) => {
    ends.push(onEnded);
    return handleFor(path);
  });
  vi.mocked(audioMixer.playUntilEnded).mockImplementation((path) => ({ handle: handleFor(path), ended: new Promise((resolve) => ends.push(resolve)) }));
  vi.mocked(audioMixer.getRandomPositive).mockReturnValue("ting");
  vi.mocked(audioMixer.getRandomNegative).mockReturnValue("buzz");
});
afterEach(() => vi.useRealTimers());

const found = (base: Base): (number | undefined)[] => base.cards.map(({ foundIndex }) => foundIndex.get());

it("the first card plays the flip sound and then its own audio", async () => {
  const base = game({ audio: AUDIO });
  expect(cardClick(base, 2)).toBeUndefined();
  expect(base.flipState.get()).toEqual([2]);
  expect(sounds).toEqual(["flip"]);
  await end();
  expect(sounds).toEqual(["flip", "card", "drop flip"]);
  expect(cardClick(base, 0)).toEqual([0, 2]);
  expect(base.flipState.get()).toEqual([0, 2]);
  expect(sounds).toHaveLength(3);
});

it("the same card again and a third card do nothing, in any play phase", () => {
  const base = game();
  cardClick(base, 1);
  expect(cardClick(base, 1)).toBeUndefined();
  expect(base.flipState.get()).toEqual([1]);
  cardClick(base, 0);
  expect(cardClick(base, 3)).toBeUndefined();
  expect(base.flipState.get()).toEqual([0, 1]);
  expect(base.playPhase.get()).toBe("Init");
});

it("takes either of two cards that show the same, and the cards that are left are a pair", async () => {
  // Cards 0 and 1 are big and large, 2 and 3 are large and huge, 4 and 5 are red and blue.
  const base = game({ texts: [["big", "large"], ["large", "huge"], ["red", "blue"]] });
  void evaluate(base, 0, 2);
  await settle();
  expect(base.foundPairs.get()).toEqual([[0, 2]]);
  void evaluate(base, 1, 4);
  await settle();
  expect(base.foundPairs.get()).toHaveLength(1);
  void evaluate(base, 3, 1);
  await settle();
  expect(base.foundPairs.get()).toEqual([[0, 2], [3, 1]]);
});

it("a mismatch plays the clicked card's audio and a negative sound, and turns back after 2000 ms", async () => {
  const base = game({ audio: AUDIO });
  base.flipState.set([2, 0]);
  void evaluate(base, 2, 0);
  expect(sounds).toEqual([]);
  await settle();
  await end();
  await end();
  expect(sounds).toEqual(["flip", "card", "drop flip", "negative", "drop card"]);
  expect(MISMATCH_DELAY_MS).toBe(2000);
  await vi.advanceTimersByTimeAsync(1999);
  expect(base.flipState.get()).toEqual([2, 0]);
  await vi.advanceTimersByTimeAsync(1);
  expect(base.flipState.get()).toEqual([]);
  expect(found(base).every((index) => index === undefined)).toBe(true);
});

it("a match marks both cards and frees the board at once", async () => {
  const base = game();
  base.flipState.set([3, 2]);
  await evaluate(base, 3, 2);
  expect(base.foundPairs.get()).toEqual([[3, 2]]);
  expect(found(base)).toEqual([undefined, undefined, 0, 0, undefined, undefined]);
  expect(base.flipState.get()).toEqual([]);
  expect(sounds).toEqual(["flip"]);
  await end();
  expect(sounds).toEqual(["flip", "positive", "drop flip"]);
});

it("the last pair waits for its audio and the feedback sound", async () => {
  const base = game({ count: 1, audio: AUDIO });
  base.flipState.set([1, 0]);
  void evaluate(base, 1, 0);
  await settle();
  await end();
  await end();
  expect(sounds).toEqual(["flip", "card", "drop flip", "positive", "drop card"]);
  expect(base.flipState.get()).toEqual([1, 0]);
  await end();
  expect(base.flipState.get()).toEqual([]);
});

it.each([0, 1, 2])("the last pair also ends when sound %i is stopped", async (endedBefore) => {
  const base = game({ count: 1, audio: AUDIO });
  base.flipState.set([1, 0]);
  void evaluate(base, 1, 0);
  await settle();
  for (let i = 0; i < endedBefore; i++) await end();
  await end("dropped");
  expect(base.flipState.get()).toEqual([]);
});

it("no card turns over behind the instructions", () => {
  const base = game({ instructions: { text: "Find the pairs", audio: null } });
  base.playPhase.set("PreStart");
  cardClick(base, 1);
  expect(base.flipState.get()).toEqual([]);
});
