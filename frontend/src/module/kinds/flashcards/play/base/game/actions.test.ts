import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { audioMixer, type AudioHandle, type AudioPath, type PlayOutcome } from "../../../../../../lib/audio";
import { createTestGame, textOf, type GameOptions } from "../testing";
import { flip, next } from "./actions";
import type { Game } from "./state";

vi.mock(import("../../../../../../lib/audio"), { spy: true });

const AUDIO = { id: "00000000-0000-4000-8000-0000000000a1", lib: "User" } as const;

/** Every sound in order, with "drop" when it is stopped. `end` ends the newest one. */
let sounds: string[] = [];
let ends: ((outcome: PlayOutcome) => void)[] = [];
const name = ({ url }: AudioPath): string => (url.includes(AUDIO.id) ? "card" : url.includes("flip_card_3") ? "flip" : url);
const handleFor = (path: AudioPath): AudioHandle => {
  sounds.push(name(path));
  return { id: name(path), play: vi.fn(), pause: vi.fn(), drop: () => sounds.push(`drop ${name(path)}`) };
};
const settle = async (): Promise<void> => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};
const end = async (outcome: PlayOutcome = "ended"): Promise<void> => {
  ends.pop()?.(outcome);
  await settle();
};
const advance = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const shown = (game: Game): string => `${textOf(game.current.get().card)} ${game.gate.get()}`;

beforeEach(() => {
  sounds = [];
  ends = [];
  vi.useFakeTimers();
  vi.spyOn(window, "postMessage").mockImplementation(() => undefined);
  vi.mocked(audioMixer.playUntilEnded).mockImplementation((path) => ({ handle: handleFor(path), ended: new Promise((resolve) => ends.push(resolve)) }));
});
afterEach(() => vi.useRealTimers());

async function turned(options: GameOptions = {}) {
  const test = createTestGame({ audio: [AUDIO, null], ...options });
  flip(test.game);
  await settle();
  return test;
}

it("a turned card shows for 6000 ms, turns back for 1000 ms, and then the next pair comes", async () => {
  const { game } = await turned();
  expect([shown(game), sounds]).toEqual(["b2 Flipping", ["flip"]]);
  await end();
  expect(sounds).toEqual(["flip", "card", "drop flip"]);
  await end();
  await advance(5999);
  expect(shown(game)).toBe("b2 Flipping");
  await advance(1);
  expect(shown(game)).toBe("b2 FinishingFlip");
  await advance(999);
  expect(shown(game)).toBe("b2 FinishingFlip");
  await advance(1);
  expect(shown(game)).toBe("b1 Waiting");
});

it("shows for 3000 ms more after sounds that end later than that", async () => {
  const { game } = await turned();
  await advance(4000);
  await end();
  await advance(4000);
  await end();
  await advance(2999);
  expect(shown(game)).toBe("b2 Flipping");
  await advance(1);
  expect(shown(game)).toBe("b2 FinishingFlip");
});

it("a card without audio has only the sound of the turn", async () => {
  await turned({ audio: [null, AUDIO] });
  await end();
  expect(sounds).toEqual(["flip"]);
});

it.each([0, 1])("when its sound is stopped after %i others, the card still turns back", async (before) => {
  const { game } = await turned();
  if (before === 1) await end();
  await end("dropped");
  // The card's own sound follows the one of the turn.
  if (before === 0) await end();
  await advance(6000);
  expect(shown(game)).toBe("b2 FinishingFlip");
  await advance(1000);
  expect(shown(game)).toBe("b1 Waiting");
});

it("does not turn behind the instructions", () => {
  const { base, game } = createTestGame({ instructions: { text: "Turn it", audio: null } });
  base.playPhase.set("PreStart");
  flip(game);
  expect(game.gate.get()).toBe("Waiting");
});

it("takes no click while the card is turned or turns back", async () => {
  const { game } = await turned({ audio: [null, null] });
  flip(game);
  await end();
  await advance(6000);
  flip(game);
  await advance(1000);
  expect([shown(game), sounds[0], sounds.filter((sound) => sound === "flip").length]).toEqual(["b1 Waiting", "flip", 1]);
});

it("next stops the turn and its sound", async () => {
  const { game } = await turned();
  next(game);
  expect([shown(game), sounds]).toEqual(["b1 Waiting", ["flip", "drop flip"]]);
  await end();
  await advance(60_000);
  expect(shown(game)).toBe("b1 Waiting");
});

it("a pair counts once when it is turned, and the last one ends the game", async () => {
  const { base, game } = await turned({ audio: [null, null], settings: { view_pairs: 2 } });
  await end();
  await advance(7000);
  expect([shown(game), base.phase.get().kind]).toEqual(["b1 Waiting", "Playing"]);
  next(game);
  expect([base.phase.get().kind, base.playPhase.get()]).toEqual(["Ending", { Ending: "Next" }]);
});

it("after the last pair the feedback shows once, and the pair stays", () => {
  const feedback = { text: "Bravo", audio: null };
  const { base, game } = createTestGame({ count: 1, feedback });
  let posts = 0;
  const set = vi.spyOn(base.feedback, "set").mockImplementation(() => void (posts += 1));
  next(game);
  next(game);
  expect([posts, set.mock.calls[0]?.[0], base.phase.get().kind, base.playPhase.get(), shown(game)]).toEqual([1, feedback, "Playing", "Init", "b0 Waiting"]);
});
