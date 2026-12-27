// Word builder: the student makes the sounds of a word on the wheel, one by one, then blends them and reads the word.
//
// One point for each sound and one for the word. After two misses the wheel shows the letter, after a third the whole
// sound, which gives no point then. Silent letters are only shown.
// Consumers: ./word-builder.tsx, ../game. Cases: word-builder.test.tsx.
import type { JigPlaySessionWheelItem, WheelSound } from "../../../../contract/index";
import { audioPathLib } from "../../../../lib/audio";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import type { GameContent } from "../common/content";
import { isSameSound, recordingOf } from "../../../groups/wheel/alef-bet/letters";
import { rightSound, wrongSound } from "../../../groups/wheel/alef-bet/sound-player";
import { createWheelState, soundNow, turnToSound, withNeeded, type GameEnv, type WheelState } from "../../../groups/wheel/alef-bet/wheel-state";
import { drawStarterWords, ownWords, type BuildWord } from "../common/word-bank";

const MISSES_TO_LETTER = 2;
const MISSES_TO_SOUND = 3;
/** The slider by itself, from one end to the other. */
const BLEND_MS = 1_600;
/** The slider need not go to the very end. */
const BLENDED = 0.97;
const SLOW_PAUSE_MS = 900;

export interface Building {
  readonly word: number;
  /** The place in the word's parts; its length when all sounds are made. */
  readonly part: number;
  readonly step: "Build" | "Blend" | "Read";
  readonly misses: number;
  /** The last check was wrong, and the wheel has not turned since. */
  readonly isWrong: boolean;
  /** Of the whole word so far. */
  readonly points: number;
  readonly mistakes: number;
}

export interface WordBuilder {
  readonly wheel: WheelState;
  readonly env: GameEnv;
  readonly playSounds: boolean;
  readonly playWords: boolean;
  /** Off: a button in place of the slider. */
  readonly hasSlider: boolean;
  readonly deal: () => readonly BuildWord[];
  readonly words: Mutable<readonly BuildWord[]>;
  /** undefined: the game is over. */
  readonly now: Mutable<Building | undefined>;
  readonly points: Mutable<number>;
  /** The words that were read in this attempt. */
  readonly results: JigPlaySessionWheelItem[];
  /** How far the slider is, 0 to 1. */
  readonly blended: Mutable<number>;
  /** The slider was let go before its end. */
  readonly isLetGo: Mutable<boolean>;
  /** The sounds of the word that the slider has passed. */
  heard: number;
  frame: number | undefined;
  timer: ReturnType<typeof setTimeout> | undefined;
}

/** The sounds a student makes, without the silent letters. */
export const soundsIn = ({ parts }: BuildWord): readonly WheelSound[] => parts.flatMap(({ sound }) => sound ?? []);

function nextPart({ parts }: BuildWord, from: number): number {
  const place = parts.findIndex(({ sound }, at) => at >= from && sound !== null);
  return place === -1 ? parts.length : place;
}

export function createWordBuilder({ letters, vowels, words: saved, play_settings: settings }: GameContent, env: GameEnv): WordBuilder {
  const own = ownWords(saved);
  const deal = (): readonly BuildWord[] => (own.length > 0 ? own : drawStarterWords(settings.rounds, env.random));
  const first = deal();
  // Play again can deal other starter words.
  const all = (own.length > 0 ? own : drawStarterWords(Number.MAX_SAFE_INTEGER, env.random)).flatMap(soundsIn);
  const onSettled = (sound: WheelSound): void => {
    const now = game.now.get();
    if (now?.isWrong === true) game.now.set({ ...now, isWrong: false });
    if (settings.play_sounds) game.wheel.player.play(isLetterOnly(game) ? { ...sound, vowel: null } : sound);
  };
  const game: WordBuilder = {
    wheel: createWheelState(
      {
        letters: withNeeded(letters, all.map(({ letter }) => letter)),
        vowels: withNeeded(vowels, all.flatMap(({ vowel }) => vowel ?? [])),
        showEnglish: settings.show_english,
        onSettled,
      },
      env,
    ),
    env,
    playSounds: settings.play_sounds,
    playWords: settings.play_words,
    hasSlider: settings.blend_slider,
    deal,
    words: createMutable(first),
    now: createMutable<Building | undefined>(undefined),
    points: createMutable(0),
    results: [],
    blended: createMutable(0),
    isLetGo: createMutable(false),
    heard: 0,
    frame: undefined,
    timer: undefined,
  };
  env.onMaxPoints(maxPoints(game));
  openWord(game, 0);
  return game;
}

/** Reactive. */
export const wordOf = ({ words, now }: WordBuilder): BuildWord | undefined => words.signal()[now.signal()?.word ?? -1];
const wordNow = ({ words, now }: WordBuilder): BuildWord | undefined => words.get()[now.get()?.word ?? -1];
const soundToMake = (game: WordBuilder): WheelSound | null => wordNow(game)?.parts[game.now.get()?.part ?? -1]?.sound ?? null;
const isLetterOnly = (game: WordBuilder): boolean => soundToMake(game)?.vowel === null;
/** Reactive: the sound to make is a letter alone, or the last one made was. */
export function letterOnly(game: WordBuilder): boolean {
  const [now, word] = [game.now.signal(), wordOf(game)];
  if (now === undefined || word === undefined) return false;
  const sound = now.step === "Build" ? word.parts[now.part]?.sound : soundsIn(word).at(-1);
  return sound?.vowel === null;
}

/** One for each sound, and one for reading it. */
const wordPoints = (word: BuildWord): number => soundsIn(word).length + 1;
export const maxPoints = ({ words }: WordBuilder): number => words.get().reduce((sum, word) => sum + wordPoints(word), 0);
export const canTurn = ({ env, now }: WordBuilder): boolean => env.isLive() && now.get()?.step === "Build";

/** Stops the slider and the slow reading. Also for when the game goes away. */
export function stopReading(game: WordBuilder): void {
  if (game.frame !== undefined) cancelAnimationFrame(game.frame);
  clearTimeout(game.timer);
  game.frame = undefined;
  game.timer = undefined;
}

function openWord(game: WordBuilder, place: number): void {
  stopReading(game);
  const word = game.words.get()[place];
  resetSlider(game);
  game.now.set(word === undefined ? undefined : { word: place, part: nextPart(word, 0), step: "Build", misses: 0, isWrong: false, points: 0, mistakes: 0 });
}

function resetSlider(game: WordBuilder): void {
  game.blended.setNeq(0);
  game.heard = 0;
}

function addPoint(game: WordBuilder): void {
  game.points.update((points) => points + 1);
  game.env.onPoints(game.points.get());
}

/** Says the sound to make. */
export function hearSound(game: WordBuilder): void {
  const sound = soundToMake(game);
  if (sound !== null && game.env.isLive()) game.wheel.player.play(sound);
}

/** `Check` */
export function check(game: WordBuilder): void {
  const { wheel } = game;
  const [now, word, sound] = [game.now.get(), wordNow(game), soundToMake(game)];
  if (now === undefined || word === undefined || sound === null || !canTurn(game) || wheel.turning.isMoving.get()) return;
  const made = soundNow(wheel);
  if (isSameSound(sound.vowel === null ? { ...made, vowel: null } : made, sound)) {
    const isEarned = now.misses < MISSES_TO_SOUND;
    if (isEarned) addPoint(game);
    const part = nextPart(word, now.part + 1);
    const isBuilt = part >= word.parts.length;
    game.now.set({ ...now, part, step: isBuilt ? "Blend" : "Build", misses: 0, isWrong: false, points: now.points + (isEarned ? 1 : 0) });
    const next = soundToMake(game);
    wheel.player.playInTurn([rightSound(), next === null || !game.playSounds ? undefined : recordingOf(next)]);
    return;
  }
  const misses = now.misses + 1;
  game.now.set({ ...now, misses, isWrong: true, mistakes: now.mistakes + 1 });
  wheel.player.playInTurn([wrongSound(), recordingOf(sound)]);
  if (misses >= MISSES_TO_SOUND) turnToSound(wheel, sound);
  else if (misses >= MISSES_TO_LETTER) turnToSound(wheel, { ...sound, vowel: null });
}

/** The slider is at `part` of its way: each sound plays as the slider gets to it. */
export function slideTo(game: WordBuilder, part: number): void {
  const word = wordNow(game);
  if (word === undefined || game.now.get()?.step !== "Blend") return;
  const sounds = soundsIn(word);
  const place = Math.min(1, Math.max(0, part));
  game.isLetGo.setNeq(false);
  game.blended.setNeq(place);
  // A fast slide skips to the last sound it passed.
  const passed = Math.min(sounds.length, Math.floor(place * sounds.length) + 1);
  const sound = sounds[passed - 1];
  if (passed > game.heard && sound !== undefined) {
    game.heard = passed;
    game.wheel.player.play(sound);
  }
  if (place >= BLENDED) read(game);
}

/** The slider was let go before the end. */
export function letGo(game: WordBuilder): void {
  if (game.now.get()?.step !== "Blend") return;
  resetSlider(game);
  game.isLetGo.setNeq(true);
}

/** The slider moves by itself, for a tap, a key, or the button in its place. */
export function blend(game: WordBuilder): void {
  if (!game.env.isLive() || game.now.get()?.step !== "Blend" || game.frame !== undefined) return;
  stopReading(game);
  resetSlider(game);
  const start = performance.now();
  const draw = (): void => {
    game.frame = undefined;
    const part = Math.min(1, (performance.now() - start) / BLEND_MS);
    slideTo(game, part);
    if (part < 1 && game.now.get()?.step === "Blend") game.frame = requestAnimationFrame(draw);
  };
  game.frame = requestAnimationFrame(draw);
}

function keepResult({ results, words, env }: WordBuilder, word: BuildWord, { points, mistakes }: Building): void {
  results.push({ label: word.meaning === "" ? word.text : `${word.text} · ${word.meaning}`, points: points + 1, max_points: wordPoints(word), mistakes });
  if (results.length === words.get().length) env.onAttempt(results);
}

function read(game: WordBuilder): void {
  const now = game.now.get();
  if (now?.step !== "Blend") return;
  stopReading(game);
  game.now.set({ ...now, step: "Read" });
  addPoint(game);
  const word = wordNow(game);
  if (word !== undefined) keepResult(game, word, now);
  const audio = word?.audio ?? null;
  const last = word === undefined ? undefined : soundsIn(word).at(-1);
  game.wheel.player.playInTurn([last === undefined ? undefined : recordingOf(last), rightSound(), audio === null || !game.playWords ? undefined : audioPathLib(audio)]);
}

/** The sounds of the word, with a pause after each. */
export function hearSlowly(game: WordBuilder): void {
  const word = wordNow(game);
  if (word === undefined || !game.env.isLive() || game.frame !== undefined) return;
  stopReading(game);
  const say = (sounds: readonly WheelSound[]): void => {
    const [first, ...rest] = sounds;
    if (first === undefined) return;
    game.wheel.player.play(first);
    game.timer = setTimeout(() => say(rest), SLOW_PAUSE_MS);
  };
  say(soundsIn(word));
}

/** The teacher's recording of the word. */
export function hearWord(game: WordBuilder): void {
  const audio = wordNow(game)?.audio ?? null;
  if (audio !== null && game.env.isLive()) game.wheel.player.playInTurn([audioPathLib(audio)]);
}

export function nextWord(game: WordBuilder): void {
  const now = game.now.get();
  if (now?.step !== "Read") return;
  openWord(game, now.word + 1);
  if (game.playSounds) hearSound(game);
}

export function playAgain(game: WordBuilder): void {
  game.words.set(game.deal());
  game.results.length = 0;
  game.env.onMaxPoints(maxPoints(game));
  game.points.set(0);
  game.env.onPoints(0);
  openWord(game, 0);
  if (game.playSounds) hearSound(game);
}
