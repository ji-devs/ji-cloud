import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { audioMixer } from "../../../../../../lib/audio";
import * as iframe from "../../../../../../lib/iframe";
import { DIRECTION_DELTA } from "../../../../../../lib/module-body/word-puzzles";
import { finish, isPlayable, newGame, type Base } from "../state";
import { createTestBase, gameOf, wordSearchOf, type PlayOptions } from "../testing";
import { clockSeconds, disposeGame, endAttempt, startClock } from "./actions";
import type { Game } from "./state";
import { cellCancel, cellDown, cellMove, cellUp, wordSearchHint } from "./word-search";

let posted: unknown[] = [];
/** The sounds that were started. */
let sounds: { readonly url: string; readonly end: () => void }[] = [];
beforeEach(() => {
  vi.useFakeTimers();
  posted = [];
  sounds = [];
  vi.spyOn(iframe, "postToJigPlayer").mockImplementation((message) => {
    posted.push(message);
    return { ok: true, value: undefined };
  });
  vi.spyOn(audioMixer, "playUntilEnded").mockImplementation(({ url }) => {
    let end = (): void => undefined;
    const ended = new Promise<"ended">((resolve) => {
      end = () => resolve("ended");
    });
    sounds.push({ url, end });
    return { handle: { id: "sound", play: vi.fn(), pause: vi.fn(), drop: vi.fn() }, ended };
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function start(options?: PlayOptions): { base: Base; game: Game } {
  const base = createTestBase(options);
  return { base, game: gameOf(base) };
}

/** Selects the stored place of word n. */
function select(game: Game, n: number): void {
  const play = wordSearchOf(game);
  const placement = play.layout.placements[n];
  const word = game.base.words[n];
  if (placement === undefined || word === undefined) throw new Error("no such word");
  const [dr, dc] = DIRECTION_DELTA[placement.dir];
  const steps = word.text.length - 1;
  cellDown(game, play, [placement.row, placement.col]);
  cellMove(game, play, [placement.row + dr * steps, placement.col + dc * steps]);
  cellUp(game, play, [placement.row + dr * steps, placement.col + dc * steps]);
}

it("a selected word is found once, with its toast, its status and its capsule", () => {
  const { base, game } = start();
  expect(game.showsTip.get()).toBe(true);
  select(game, 0);
  select(game, 0);
  expect(game.found.get()).toEqual([base.words[0]?.id]);
  expect(wordSearchOf(game).foundCells.get()).toHaveLength(1);
  expect(game.toast.get()).toMatchObject({ word: "Maccabee", color: "#2565d5" });
  expect(game.status.get()).toBe("Found: Maccabee. 1 of 8");
  expect([game.showsTip.get(), base.isFirstPlay]).toEqual([false, false]);
  vi.advanceTimersByTime(2499);
  expect(game.toast.get()).toBeDefined();
  vi.advanceTimersByTime(1);
  expect(game.toast.get()).toBeUndefined();
});

it("other cells find nothing and leave no selection", () => {
  const { game } = start();
  const play = wordSearchOf(game);
  cellDown(game, play, [0, 0]);
  cellUp(game, play, [0, 2]);
  expect([game.found.get(), play.selection.get()]).toEqual([[], undefined]);
});

it("the sounds of found words play one after the other", async () => {
  const audio = (n: number) => ({ id: `00000000-0000-0000-0000-00000000000${n}`, lib: "User" as const });
  const { base, game } = start({ settings: { play_word_sound: true }, change: (content) => ({ ...content, words: content.words.map((word, n) => ({ ...word, audio: audio(n) })) }) });
  select(game, 0);
  select(game, 1);
  expect([sounds.length, base.playing.get()]).toEqual([1, base.words[0]?.id]);
  sounds[0]?.end();
  await vi.advanceTimersByTimeAsync(0);
  expect([sounds.length, base.playing.get()]).toEqual([2, base.words[1]?.id]);
});

it("nothing is found before the play has begun, nor by a selection that was given up", () => {
  const { base, game } = start({ phase: "PreStart" });
  select(game, 0);
  expect(game.found.get()).toEqual([]);
  base.playPhase.set("Playing");
  const play = wordSearchOf(game);
  cellDown(game, play, [0, 0]);
  cellCancel(play);
  expect(play.selection.get()).toBeUndefined();
});

it("a hint flashes the first letter of a word that is not found, counts, and marks the word", () => {
  const { base, game } = start();
  const play = wordSearchOf(game);
  wordSearchHint(game, play);
  const flash = play.flash.get();
  const [hinted] = game.hinted;
  const placement = play.layout.placements.find(({ word_id }) => word_id === hinted);
  expect(flash).toEqual([placement?.row, placement?.col]);
  expect(game.hints).toBe(1);
  vi.advanceTimersByTime(1500);
  expect(play.flash.get()).toBeUndefined();
  for (const n of base.words.keys()) select(game, n);
  wordSearchHint(game, play);
  expect(game.hints).toBe(1);
});

it("all words end the attempt; a worse second one does not replace the best; Done reports once", () => {
  const { base, game } = start();
  wordSearchHint(game, wordSearchOf(game));
  for (const n of base.words.keys()) select(game, n);
  expect(game.phase.get()).toMatchObject({ kind: "Score", info: { score: 95, stars: 3, found: 8, hints: 1, isBest: true, best: 95 } });
  newGame(base);
  const second = gameOf(base);
  expect(second).not.toBe(game);
  expect(second.showsTip.get()).toBe(false);
  endAttempt(second);
  expect(second.phase.get()).toMatchObject({ kind: "Score", info: { score: 0, isBest: false, best: 95 } });
  expect(posted).toEqual([]);
  finish(base);
  finish(base);
  expect(posted).toHaveLength(2);
  expect(posted[0]).toMatchObject({ AddCodeSessionInfo: { WordPuzzles: { best_score: 95, words_total: 8, best_words_found: 8, hints_used_on_best: 1 } } });
  expect(posted[1]).toHaveProperty("AddPoints");
  expect(base.playPhase.get()).toEqual({ Ending: "Next" });
  // Where nobody moves on, another round is a real one.
  newGame(base);
  expect(base.playPhase.get()).toBe("Playing");
});

it("the clock counts each second and a countdown ends the attempt", () => {
  const { base, game } = start({ settings: { timer: { CountDown: { seconds: 5 } } } });
  expect(base.settings.timer).toEqual({ CountDown: { seconds: 60 } });
  startClock(game);
  startClock(game);
  vi.advanceTimersByTime(59_000);
  expect([game.elapsed.get(), clockSeconds(game, 59), game.phase.get().kind]).toEqual([59, 1, "Playing"]);
  vi.advanceTimersByTime(1000);
  expect(game.phase.get()).toMatchObject({ kind: "Score", info: { seconds: 60 } });
  vi.advanceTimersByTime(5000);
  expect(game.elapsed.get()).toBe(60);
  disposeGame(game);
});

it("without a score card, Well done! shows and the module ends 1.5 seconds later", () => {
  const { base, game } = start({ settings: { show_score: false } });
  endAttempt(game);
  expect(game.phase.get()).toEqual({ kind: "WellDone" });
  disposeGame(game);
  vi.advanceTimersByTime(1499);
  expect(base.playPhase.get()).toBe("Playing");
  vi.advanceTimersByTime(1);
  expect(base.playPhase.get()).toEqual({ Ending: "Next" });
});

it("feedback with content shows before the module ends", () => {
  const { base } = start({ change: (content) => ({ ...content, base: { ...content.base, feedback: { text: "Bravo", audio: null, always_show: false } } }) });
  finish(base);
  expect([base.feedback.get(), base.playPhase.get()]).toEqual([expect.objectContaining({ text: "Bravo" }), "Playing"]);
  base.handleModuleAssistEnded?.("Feedback");
  expect(base.playPhase.get()).toEqual({ Ending: "Next" });
});

it("the player's own buttons report only a finished attempt", () => {
  const { base, game } = start();
  base.handleNavigation?.("Previous");
  expect(posted).toEqual(["Previous"]);
  endAttempt(game);
  base.handleNavigation?.("Next");
  expect(posted).toEqual(["Previous", expect.objectContaining({ AddCodeSessionInfo: expect.anything() as unknown }), "Next"]);
});

it("an incomplete module has no game", () => {
  const base = createTestBase({ change: (content) => ({ ...content, word_search: null }) });
  expect([isPlayable(base), base.game.get()]).toEqual([false, undefined]);
});
