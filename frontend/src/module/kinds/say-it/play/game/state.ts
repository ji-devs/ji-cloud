// The course of a Say It: the student goes through the words, and says each until it is good enough or the tries are used.
//
// A try counts only once it was checked. What went wrong meanwhile (no microphone, no connection, nothing to hear) costs
// nothing, and the student can go on without that word, which then counts neither for nor against them. If no try was ever
// checked, that holds for all the words, also when the student leaves the activity without going through them.
// A recording is let go of when the student goes on.
// Consumers: ../base.ts, ../view. Cases: ./state.test.ts.
import type { SayItContent, SayItItem } from "../../../../../contract/index";
import { rethrowIfCrash } from "../../../../../lib/crash";
import { isSayItTextComplete } from "../../../../../lib/module-body/say-it";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import { createAudioRecorder, type AudioRecorder } from "../../../../systems/audio-input/recorder";
import { scoreSpeech } from "../../common/score";
import { whatWasHeard } from "./listen";
import { createSounds, type Sounds } from "./sounds";

export interface Word {
  readonly item: SayItItem;
  /** The best of the tries; null before the first one that was checked. */
  readonly best: number | null;
  readonly tries: number;
  /** The student went on without a try that was checked. */
  readonly isSkipped: boolean;
}

/** Why a try was not checked. */
export type Trouble = "microphone" | "not-checked" | "nothing-heard";

export type Screen =
  | { readonly kind: "ready" }
  /** The browser may be asking about the microphone. */
  | { readonly kind: "starting" }
  | { readonly kind: "recording" }
  | { readonly kind: "checking" }
  | { readonly kind: "scored"; readonly score: number; readonly isPassed: boolean; readonly recording: File }
  | { readonly kind: "trouble"; readonly trouble: Trouble }
  | { readonly kind: "end" };

export interface GameEnv {
  /** At the start, and after every change of what a word counts for. */
  readonly onWords: (words: readonly Word[]) => void;
  readonly onDone: () => void;
}

export interface Game {
  readonly content: SayItContent;
  readonly words: Mutable<readonly Word[]>;
  /** The place of the word that is asked for now. */
  readonly at: Mutable<number>;
  readonly screen: Mutable<Screen>;
  readonly sounds: Sounds;
  /** While it records: how loud it was, ten times a second, and for how long. */
  readonly loudness: Mutable<readonly number[]>;
  readonly env: GameEnv;
  readonly recorder: AudioRecorder;
  timer: ReturnType<typeof setInterval> | undefined;
  /** A try could not be checked. */
  hasTrouble: boolean;
  /** Ends the work on the try that is going on. */
  cancel: (() => void) | undefined;
}

const TICK_MS = 100;
/** Longer than any sentence takes. */
const MAX_TICKS = 200;
/** A tap by mistake, not a word. */
const MIN_TICKS = 4;

export const secondsOf = (loudness: readonly number[]): number => Math.floor((loudness.length * TICK_MS) / 1000);

export function createGame(content: SayItContent, env: GameEnv): Game {
  const words = content.items.filter(({ text }) => isSayItTextComplete(text)).map((item) => ({ item, best: null, tries: 0, isSkipped: false }));
  return {
    content,
    words: createMutable<readonly Word[]>(words),
    at: createMutable(0),
    screen: createMutable<Screen>({ kind: words.length === 0 ? "end" : "ready" }),
    sounds: createSounds(),
    loudness: createMutable<readonly number[]>([]),
    env,
    recorder: createAudioRecorder(),
    timer: undefined,
    hasTrouble: false,
    cancel: undefined,
  };
}

export function begin(game: Game): void {
  report(game);
  hearInstructions(game);
}

/**
 * Until a try is checked, nobody knows whether the microphone and the check work at all. So once one went wrong, no word
 * counts, as the student may leave now. They all count again after the first try that is checked.
 */
function report({ words, hasTrouble, env }: Game): void {
  const all = words.get();
  const isUnable = hasTrouble && all.every(({ best }) => best === null);
  env.onWords(isUnable ? all.map((word) => ({ ...word, isSkipped: true })) : all);
}

function showTrouble(game: Game, trouble: Trouble): void {
  game.screen.set({ kind: "trouble", trouble });
  if (game.hasTrouble) return;
  game.hasTrouble = true;
  report(game);
}

export function hearInstructions({ content, sounds }: Game): void {
  if (content.instructions.audio !== null) sounds.play("instructions", content.instructions.audio);
}

/** Reactive. */
export const wordNow = (game: Game): Word | undefined => game.words.signal()[game.at.signal()];

const current = (game: Game): Word | undefined => game.words.get()[game.at.get()];

/** Plays the teacher's recording of the word, or stops it. */
export function hearTeacher(game: Game): void {
  const audio = current(game)?.item.audio ?? null;
  if (game.sounds.playing.get() === "teacher") game.sounds.stop();
  else if (audio !== null) game.sounds.play("teacher", audio);
}

/** Plays what the student said just now, or stops it. */
export function hearMyself({ screen, sounds }: Game): void {
  const now = screen.get();
  if (sounds.playing.get() === "me") sounds.stop();
  else if (now.kind === "scored") sounds.play("me", now.recording);
}

export const triesLeft = (game: Game, { tries }: Word): number => Math.max(0, game.content.play_settings.tries - tries);

/** Records, until the student stops it or it is long enough. */
export async function say(game: Game): Promise<void> {
  const { screen, sounds, loudness, recorder } = game;
  const word = current(game);
  if (word === undefined || triesLeft(game, word) === 0 || ["starting", "recording", "checking"].includes(screen.get().kind)) return;
  // The microphone would hear it.
  sounds.stop();
  loudness.set([]);
  screen.set({ kind: "starting" });
  let isCancelled = false;
  game.cancel = () => {
    isCancelled = true;
  };
  try {
    await recorder.start();
  } catch (error) {
    rethrowIfCrash(error);
    if (!isCancelled) showTrouble(game, "microphone");
    return;
  }
  if (isCancelled) {
    await drop(recorder);
    return;
  }
  screen.set({ kind: "recording" });
  game.timer = setInterval(() => {
    loudness.update((before) => [...before, recorder.loudness()]);
    if (loudness.get().length >= MAX_TICKS) void stopSaying(game);
  }, TICK_MS);
  game.cancel = () => void drop(recorder);
}

/** Ends a recording that nobody will hear. */
async function drop(recorder: AudioRecorder): Promise<void> {
  try {
    await recorder.stop();
  } catch (error) {
    rethrowIfCrash(error);
  }
}

/** The student has said it: finds out how well. */
export async function stopSaying(game: Game): Promise<void> {
  const { screen, recorder, loudness } = game;
  const word = current(game);
  if (word === undefined || screen.get().kind !== "recording") return;
  if (loudness.get().length < MIN_TICKS) {
    stopWork(game);
    showTrouble(game, "nothing-heard");
    return;
  }
  clearInterval(game.timer);
  const aborter = new AbortController();
  game.cancel = () => aborter.abort();
  screen.set({ kind: "checking" });
  let recording: File | undefined;
  let heard: string | undefined;
  try {
    recording = await recorder.stop();
    if (!aborter.signal.aborted) heard = await whatWasHeard(recording, word.item.text, aborter.signal);
  } catch (error) {
    rethrowIfCrash(error);
  }
  if (aborter.signal.aborted) return;
  game.cancel = undefined;
  if (recording === undefined || heard === undefined) showTrouble(game, "not-checked");
  else if (heard.trim() === "") showTrouble(game, "nothing-heard");
  else finishTry(game, word, scoreSpeech(word.item.text, heard, game.content.pronunciation), recording);
}

function finishTry(game: Game, word: Word, score: number, recording: File): void {
  const { play_settings, passed, not_yet } = game.content;
  const isPassed = play_settings.pass_mark === null || score >= play_settings.pass_mark;
  const next = { ...word, best: Math.max(word.best ?? 0, score), tries: word.tries + 1 };
  setWord(game, next);
  game.screen.set({ kind: "scored", score, isPassed, recording });
  // The teacher's words for "not yet" ask for another try, so they are not for the last one.
  const feedback = isPassed ? passed : triesLeft(game, next) > 0 ? not_yet : undefined;
  if (feedback?.audio) game.sounds.play("feedback", feedback.audio);
}

function setWord(game: Game, word: Word): void {
  game.words.update((words) => words.map((other) => (other.item.id === word.item.id ? word : other)));
  report(game);
}

/** Goes on to the next word, or to the end. A word that was never checked is skipped. */
export function goOn(game: Game): void {
  stopWork(game);
  const word = current(game);
  if (word !== undefined && word.best === null) setWord(game, { ...word, isSkipped: true });
  if (game.at.get() + 1 >= game.words.get().length) {
    game.screen.set({ kind: "end" });
    return;
  }
  game.at.update((at) => at + 1);
  game.screen.set({ kind: "ready" });
}

function stopWork(game: Game): void {
  game.sounds.stop();
  clearInterval(game.timer);
  game.cancel?.();
  game.cancel = undefined;
}

/** The JIG player was paused, or the page is left: a try that is going on starts again. */
export function interrupt(game: Game): void {
  const { kind } = game.screen.get();
  stopWork(game);
  if (kind === "starting" || kind === "recording" || kind === "checking") game.screen.set({ kind: "ready" });
}

export function dispose(game: Game): void {
  interrupt(game);
  game.recorder.close();
}

const counted = (words: readonly Word[]): readonly Word[] => words.filter(({ isSkipped }) => !isSkipped);

/** Of those that were said, 0 to 100; null when none was. */
export function averageOf(words: readonly Word[]): number | null {
  const said = counted(words);
  return said.length === 0 ? null : Math.round(said.reduce((sum, { best }) => sum + (best ?? 0), 0) / said.length);
}

/** How much of all there is to say was said, and how well: 0 to 1. The words that could not be checked are no part of it. */
export function partOf(words: readonly Word[]): number {
  const said = counted(words);
  return said.length === 0 ? 0 : said.reduce((sum, { best }) => sum + (best ?? 0), 0) / 100 / said.length;
}
