import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { SayItContent } from "../../../../../contract/index";
import { contentOf, fakeWorld, hears, itemOf, recorder, RECORDING, type Sounds } from "../testing";
import { averageOf, begin, createGame, dispose, goOn, hearTeacher, interrupt, partOf, say, secondsOf, stopSaying, triesLeft, type Game, type Word } from "./state";

vi.mock("../../../../systems/audio-input/recorder", async () => {
  const { recorder: fake } = await import("../testing");
  return { createAudioRecorder: () => fake };
});

let sounds: Sounds;
beforeEach(() => {
  vi.useFakeTimers();
  sounds = fakeWorld();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  for (const mock of [...Object.values(recorder), hears]) mock.mockReset();
});

function start(change: Partial<SayItContent> = {}) {
  const onWords = vi.fn<(words: readonly Word[]) => void>();
  const game = createGame(contentOf(change), { onWords, onDone: vi.fn() });
  return { game, onWords };
}
const settings = (change: Partial<SayItContent["play_settings"]>): Partial<SayItContent> => ({ play_settings: { tries: 3, pass_mark: 70, counts_in_score: true, ...change } });

/** Speaks for a second, and waits for the answer. */
async function speak(game: Game, heard: string | undefined): Promise<void> {
  hears.mockReturnValue(heard);
  await say(game);
  await vi.advanceTimersByTimeAsync(1000);
  void stopSaying(game);
  await vi.advanceTimersByTimeAsync(1000);
}
const now = ({ screen }: Game): string => {
  const screenNow = screen.get();
  return screenNow.kind === "trouble" ? screenNow.trouble : screenNow.kind;
};
const wordOf = ({ words }: Game, at = 0): Word => {
  const word = words.get()[at];
  if (word === undefined) throw new Error("no such word");
  return word;
};

it("records, checks and scores a try, and keeps the best", async () => {
  const { game, onWords } = start();
  hears.mockReturnValue("שלום");
  await say(game);
  expect(now(game)).toBe("recording");
  await vi.advanceTimersByTimeAsync(1250);
  expect([game.loudness.get().length, secondsOf(game.loudness.get()), game.loudness.get()[0]]).toEqual([12, 1, 0.5]);
  void stopSaying(game);
  expect(now(game)).toBe("checking");
  await vi.advanceTimersByTimeAsync(1000);
  expect(game.screen.get()).toMatchObject({ kind: "scored", score: 100, isPassed: true });
  expect([hears.mock.lastCall, wordOf(game).best, triesLeft(game, wordOf(game)), onWords.mock.calls.length]).toEqual([["Hebrew"], 100, 2, 1]);
  await speak(game, "משהו אחר");
  expect(game.screen.get()).toMatchObject({ kind: "scored", isPassed: false });
  expect(wordOf(game)).toMatchObject({ best: 100, tries: 2 });
  goOn(game);
  await speak(game, "Good morning!");
  expect([hears.mock.lastCall, wordOf(game, 1).best]).toEqual([["English"], 100]);
});

it("has no more tries than the teacher set, and passes any score without a pass mark", async () => {
  const { game } = start(settings({ tries: 1, pass_mark: null }));
  await speak(game, "לא");
  expect(game.screen.get()).toMatchObject({ kind: "scored", isPassed: true });
  await say(game);
  expect([now(game), recorder.start.mock.calls.length]).toEqual(["scored", 1]);
});

it("plays the teacher's words after a try, but does not ask for another one after the last", async () => {
  const [passed, not_yet] = ["b1", "b2"].map((end) => ({ text: null, audio: { ...RECORDING, id: RECORDING.id.slice(0, -2) + end } }));
  const { game } = start({ ...settings({ tries: 2 }), passed: passed ?? contentOf().passed, not_yet: not_yet ?? contentOf().not_yet });
  await speak(game, "לא");
  expect(sounds.started.map((url) => /b\d/.exec(url)?.[0])).toEqual(["b2"]);
  await speak(game, "לא");
  expect([sounds.started.length, game.sounds.playing.get()]).toEqual([1, null]);
  goOn(game);
  await speak(game, "good morning");
  expect([sounds.started.length, game.sounds.playing.get()]).toEqual([2, "feedback"]);
  await sounds.end();
  expect(game.sounds.playing.get()).toBeNull();
});

it("uses up no try for what could not be checked", async () => {
  const { game } = start();
  recorder.start.mockRejectedValueOnce(new Error("not allowed"));
  await say(game);
  expect(now(game)).toBe("microphone");
  await speak(game, undefined);
  expect(now(game)).toBe("not-checked");
  await speak(game, "  ");
  expect(now(game)).toBe("nothing-heard");
  recorder.stop.mockRejectedValueOnce(new Error("no file"));
  await speak(game, "שלום");
  expect(now(game)).toBe("not-checked");
  // A tap by mistake is not sent anywhere.
  hears.mockClear();
  await say(game);
  await vi.advanceTimersByTimeAsync(200);
  await stopSaying(game);
  await vi.advanceTimersByTimeAsync(2000);
  expect([now(game), hears.mock.calls.length, wordOf(game).tries]).toEqual(["nothing-heard", 0, 0]);
});

it("skips a word that was never checked, which counts neither for nor against", async () => {
  const { game, onWords } = start();
  await speak(game, "שלום");
  goOn(game);
  await speak(game, undefined);
  goOn(game);
  expect([wordOf(game, 1).isSkipped, averageOf(game.words.get()), partOf(game.words.get()), onWords.mock.calls.length]).toEqual([true, 50, 0.5, 3]);
  await speak(game, "תודה");
  expect([averageOf(game.words.get()), partOf(game.words.get())]).toEqual([100, 1]);
  // Trouble after a try that was checked skips nothing.
  await speak(game, undefined);
  goOn(game);
  expect([wordOf(game, 2).isSkipped, now(game)]).toEqual([false, "end"]);
});

it("counts no word against a student who leaves because nothing works, until a try is checked", async () => {
  const { game, onWords } = start();
  const skipped = (): readonly boolean[] | undefined => onWords.mock.lastCall?.[0].map(({ isSkipped }) => isSkipped);
  begin(game);
  expect(skipped()).toEqual([false, false, false]);
  recorder.start.mockRejectedValueOnce(new Error("not allowed"));
  await say(game);
  expect([skipped(), wordOf(game).isSkipped]).toEqual([[true, true, true], false]);
  goOn(game);
  expect(skipped()).toEqual([true, true, true]);
  // It works after all: only the word that was passed over stays out.
  await speak(game, "good morning");
  expect(skipped()).toEqual([true, false, false]);
  // Who leaves after that has not finished.
  goOn(game);
  await speak(game, undefined);
  expect(skipped()).toEqual([true, false, false]);
});

it("stops by itself when a recording gets too long", async () => {
  const { game } = start();
  hears.mockReturnValue("שלום");
  await say(game);
  await vi.advanceTimersByTimeAsync(60_000);
  expect([game.loudness.get().length, now(game), recorder.stop.mock.calls.length]).toEqual([200, "scored", 1]);
});

it("does not record what it plays", async () => {
  const { game } = start();
  hearTeacher(game);
  expect(game.sounds.playing.get()).toBe("teacher");
  await say(game);
  expect(game.sounds.playing.get()).toBeNull();
  dispose(game);
});

it("goes back to the word when it is interrupted, and lets go of the microphone", async () => {
  const { game } = start();
  await say(game);
  interrupt(game);
  await vi.advanceTimersByTimeAsync(1000);
  expect([now(game), recorder.stop.mock.calls.length, game.loudness.get().length]).toEqual(["ready", 1, 0]);
  // Also when the browser answers about the microphone only now.
  let allow: () => void = () => undefined;
  recorder.start.mockReturnValueOnce(new Promise((resolve) => { allow = resolve; }));
  void say(game);
  interrupt(game);
  allow();
  await vi.advanceTimersByTimeAsync(1000);
  expect([now(game), recorder.stop.mock.calls.length]).toEqual(["ready", 2]);
  // An answer that comes after it is not used.
  hears.mockReturnValue("שלום");
  await say(game);
  await vi.advanceTimersByTimeAsync(1000);
  void stopSaying(game);
  await vi.advanceTimersByTimeAsync(500);
  interrupt(game);
  await vi.advanceTimersByTimeAsync(5000);
  expect([now(game), wordOf(game).tries]).toEqual(["ready", 0]);
  dispose(game);
  expect(recorder.close).toHaveBeenCalledOnce();
});

it("leaves out words that nobody can say, and ends at once without any", () => {
  expect(start({ items: [itemOf(" "), itemOf("yes")] }).game.words.get().map(({ item }) => item.text)).toEqual(["yes"]);
  const { game } = start({ items: [] });
  expect([now(game), averageOf(game.words.get()), partOf(game.words.get())]).toEqual(["end", null, 0]);
});
