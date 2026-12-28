import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { audioMixer, type AudioHandle, type AudioPath, type PlayOutcome } from "../../../../../../lib/audio";
import { SUCCESS_TIME } from "../../../config";
import { createTestGame, JIG, questionId, type GameOptions } from "../testing";
import { calculatePointCount, evaluate, next } from "./actions";
import type { Game, Round } from "./state";

vi.mock(import("../../../../../../lib/audio"), { spy: true });

const AUDIO = { id: "00000000-0000-4000-8000-0000000000a1", lib: "User" } as const;

/** Every sound in order, with "drop" when it is stopped. `end` ends the newest one. */
let sounds: string[] = [];
let ends: ((outcome: PlayOutcome) => void)[] = [];
let sent: unknown[] = [];
const name = ({ url }: AudioPath): string => (url.includes(AUDIO.id) ? "card" : (/feedback-(\w+)/.exec(url)?.[1] ?? url));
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

beforeEach(() => {
  sounds = [];
  ends = [];
  sent = [];
  vi.useFakeTimers();
  vi.spyOn(window, "postMessage").mockImplementation((message: { data: unknown }) => {
    sent.push(message.data);
  });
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

const roundOf = (game: Game): Round => {
  const round = game.current.get();
  if (round === undefined) throw new Error("no round");
  return round;
};
const setup = (options: GameOptions = {}) => {
  const test = createTestGame(options);
  return { ...test, first: roundOf(test.game) };
};
async function answer(game: Game, pairId: number): Promise<void> {
  evaluate(game, pairId, roundOf(game));
  await settle();
}

it("a right answer plays the choice's audio and a positive sound, and moves on after 3000 ms", async () => {
  const { game, first } = setup({ audio: AUDIO });
  evaluate(game, 3, first);
  // The points go out in the click itself, the sound a microtask later.
  expect([first.phase.get(), sent, sounds]).toEqual([{ correct: 3 }, [{ AddPoints: 2 }], []]);
  await settle();
  expect(sounds).toEqual(["card"]);
  await end();
  expect(sounds).toEqual(["card", "positive", "drop card"]);
  await end();
  expect(SUCCESS_TIME).toBe(3000);
  await vi.advanceTimersByTimeAsync(2999);
  expect(game.current.get()).toBe(first);
  await vi.advanceTimersByTimeAsync(1);
  expect(roundOf(game).target.pairId).toBe(2);
  expect(sounds.at(-1)).toBe("drop positive");
});

it("the next round waits for sounds longer than 3000 ms", async () => {
  const { game, first } = setup();
  await answer(game, 3);
  await vi.advanceTimersByTimeAsync(5000);
  expect(game.current.get()).toBe(first);
  await end();
  expect(game.current.get()).not.toBe(first);
});

it("when the choice's audio is stopped, no positive sound plays and the round still ends at 3000 ms", async () => {
  const { game, first } = setup({ audio: AUDIO });
  await answer(game, 3);
  await end("dropped");
  expect(sounds).toEqual(["card"]);
  await vi.advanceTimersByTimeAsync(2999);
  expect(game.current.get()).toBe(first);
  await vi.advanceTimersByTimeAsync(1);
  expect(game.current.get()).not.toBe(first);
});

it("a wrong answer plays a negative sound and then the choice's audio, and counts once", async () => {
  const { base, game, first } = setup({ audio: AUDIO });
  await answer(game, 1);
  expect([first.phase.get(), first.wrong.get(), sounds]).toEqual(["Waiting", [1], ["negative"]]);
  await end();
  expect(sounds).toEqual(["negative", "card", "drop negative"]);
  await answer(game, 1);
  expect(base.playReport.rounds[0]?.failed_tries).toBe(1);
  await answer(game, 0);
  await answer(game, 2);
  expect(base.playReport.rounds[0]?.failed_tries).toBe(3);
  expect(sent).toEqual([]);
  await answer(game, 3);
  expect(sent).toEqual([{ AddPoints: 0 }]);
});

it("takes no answer behind the instructions", () => {
  const { base, game, first } = setup({ instructions: { text: "Choose", audio: null } });
  base.playPhase.set("PreStart");
  evaluate(game, 3, first);
  expect(first.phase.get()).toBe("Waiting");
  base.playPhase.set("Playing");
  evaluate(game, 3, first);
  expect(first.phase.get()).toEqual({ correct: 3 });
});

it("an answered round takes no more answers", async () => {
  const { base, game } = setup();
  await answer(game, 3);
  await answer(game, 3);
  await answer(game, 0);
  expect([sent, base.playReport.rounds[0]?.failed_tries]).toEqual([[{ AddPoints: 2 }], 0]);
});

it("the game that left the page does not move on", async () => {
  const { game, first } = setup();
  await answer(game, 3);
  game.transition.cancel();
  await end();
  await vi.advanceTimersByTimeAsync(10_000);
  expect(game.current.get()).toBe(first);
});

it("after the last round the report comes before the end, with the tries and the question of each round", async () => {
  const { base, game } = setup({ withQuestions: true, settings: { n_rounds: 2 } });
  await answer(game, 0);
  next(game);
  expect(base.phase.get().kind).toBe("Playing");
  next(game);
  const rounds = [
    { card_index: 3, failed_tries: 1, question_id: questionId(3) },
    { card_index: 2, failed_tries: 0, question_id: questionId(2) },
  ];
  expect(sent).toEqual([{ AddCodeSessionInfo: { CardQuiz: { stable_module_id: JIG, rounds } } }]);
  expect([base.phase.get().kind, base.playPhase.get()]).toEqual(["Ending", { Ending: "Next" }]);
});

it("the last round stays while the feedback shows", () => {
  const feedback = { text: "Bravo", audio: null };
  const { base, game, first } = setup({ settings: { n_rounds: 1 }, feedback });
  next(game);
  expect([base.phase.get().kind, base.playPhase.get(), base.feedback.get(), game.current.get()]).toEqual(["Playing", "Init", feedback, first]);
});

it("a choice of another pair with the text of the right one is right", async () => {
  const { base, game, first } = setup({ answers: ["same", "other", "same"] });
  await answer(game, 0);
  expect(first.phase.get()).toEqual({ correct: 0 });
  expect(base.playReport.rounds[0]).toEqual({ card_index: 2, failed_tries: 0 });
});

it.each([[0, 2], [1, 1], [2, 0], [9, 0]])("%i wrong answers leave %i points", (tries, points) => {
  expect(calculatePointCount(tries)).toBe(points);
});
