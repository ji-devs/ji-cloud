// The state of a Word Puzzles play: the puzzle, the best attempt, and what is reported to the JIG player.
//
// Owns: entry/module/word-puzzles/play/src/base/state.rs.
// Consumers: base.tsx, ../index.ts and game/. Cases: base.test.tsx.
import type {
  AssessReviewDeal,
  Audio,
  Backgrounds,
  JigPlaySessionWordResult,
  ModuleAssist,
  ModuleAssistUi,
  ModuleId,
  StableModuleId,
  ThemeId,
  Timer,
  WordItem,
  WordLanguage,
  WordPuzzlesContent,
  WordPuzzlesMode,
  WordPuzzlesPlaySettings,
  WordSearchLayout,
} from "../../../../../contract/index";
import { assessReviewSeedU32 } from "../../../../../contract/index";
import { audioMixer, audioPathLib, type AudioHandle } from "../../../../../lib/audio";
import { unwrapJi } from "../../../../../lib/crash";
import { assessReviewDealFromUrl, postToJigPlayer } from "../../../../../lib/iframe";
import { moduleAssistHasContent } from "../../../../../lib/module-body/body";
import { isWordPuzzlesContentComplete } from "../../../../../lib/module-body/word-puzzles";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import { random as pageRandom, type Random } from "../../../../../lib/random";
import { setPlayPhase, type InitFromRawArgs, type InitSource, type ModulePlayPhase, type PlayBase } from "../../../../shell/play/entry/state";
import type { RawData } from "../../body";
import { bankPlayForContent } from "../../common/bank-play";
import { createBoard, type Board } from "../../../../systems/word-puzzles/crossword";
import { defaultInstructions, MAX_COUNTDOWN_SECONDS, MIN_COUNTDOWN_SECONDS } from "../../../../../lib/module-body/word-puzzles/domain";
import { isBetter, points } from "../../common/scoring";
import { playerStrings, type PlayerStrings } from "../../common/strings";
import { createGame, type Game } from "./game/state";

const U8_MAX = 0xff;

/** The best finished attempt of this visit. */
export interface Best {
  readonly score: number;
  readonly found: number;
  readonly hints: number;
  /** Each word that counts: found, and with a hint. */
  readonly words: readonly JigPlaySessionWordResult[];
}

/** What a finished attempt reports: the words found and the words a hint was used on, by id. */
export interface Attempt {
  readonly score: number;
  readonly hints: number;
  readonly found: readonly string[];
  readonly hinted: readonly string[];
}

export interface WordSound {
  readonly id: string;
  readonly audio: Audio;
}

/** A grid to play; without one the module ends as soon as it may start. */
export type Puzzle =
  | { readonly mode: "WordSearch"; readonly layout: WordSearchLayout }
  | { readonly mode: "Crossword"; readonly board: Board };

export interface Base extends PlayBase {
  readonly moduleId: ModuleId;
  readonly stableModuleId: StableModuleId;
  readonly themeId: ThemeId;
  readonly backgrounds: Backgrounds;
  readonly instructions: ModuleAssist;
  /** The text of the instructions, or the default for the topic. */
  readonly banner: string;
  /** Shown after Done, before the player moves on. */
  readonly endFeedback: ModuleAssist;
  readonly feedback: Mutable<ModuleAssist | ModuleAssistUi | null>;
  readonly playPhase: Mutable<ModulePlayPhase>;
  readonly source: InitSource;
  readonly language: WordLanguage;
  readonly strings: PlayerStrings;
  readonly settings: WordPuzzlesPlaySettings;
  readonly words: readonly WordItem[];
  readonly puzzle: Puzzle | undefined;
  /** The words that count: all of a word search, the placed ones of a crossword. */
  readonly total: number;
  readonly random: Random;
  best: Best | undefined;
  /** The score goes to the JIG player once per visit. */
  isReported: boolean;
  /** No attempt has found a word yet: the drag tip shows. */
  isFirstPlay: boolean;
  readonly game: Mutable<Game | undefined>;
  /** The word whose sound plays. */
  readonly playing: Mutable<string | undefined>;
  /** What plays now, and the sounds of found words that wait for it. */
  sound: { readonly handle: AudioHandle; readonly id: string | undefined } | undefined;
  waitingSounds: readonly WordSound[];
}

/** The mode, the words and the grid that are played. The mode of an unplayable module is its own. */
interface Played {
  readonly mode: WordPuzzlesMode;
  readonly words: readonly WordItem[];
  readonly puzzle: Puzzle | undefined;
}

function crosswordPuzzle(board: Board | undefined): Puzzle | undefined {
  return board === undefined ? undefined : { mode: "Crossword", board };
}

/** Assess & Review JIGs: the words dealt to this play, and a grid made for them. */
function dealtPlay(content: WordPuzzlesContent, deal: AssessReviewDeal | undefined): Played {
  const play = bankPlayForContent(content, deal === undefined ? undefined : { questionIds: deal.question_ids, seed: assessReviewSeedU32(deal) });
  if (play === undefined) return { mode: content.mode, words: content.words, puzzle: undefined };
  const { mode, words } = play;
  if (play.mode === "WordSearch") return { mode, words, puzzle: { mode: "WordSearch", layout: play.layout } };
  return { mode, words, puzzle: crosswordPuzzle(createBoard(play.layout, words, content.topic.language)) };
}

/** The saved grid, when the content is complete. */
function savedPlay(content: WordPuzzlesContent): Played {
  const { mode, words, word_search, crossword, topic } = content;
  const played = { mode, words };
  if (!isWordPuzzlesContentComplete(content)) return { ...played, puzzle: undefined };
  if (mode === "WordSearch") return { ...played, puzzle: word_search === null ? undefined : { mode, layout: word_search } };
  return { ...played, puzzle: crossword === null ? undefined : crosswordPuzzle(createBoard(crossword, words, topic.language)) };
}

/** The countdown between 1 and 10 minutes, whatever is stored. */
function clampTimer(timer: Timer): Timer {
  if (typeof timer === "string") return timer;
  return { CountDown: { seconds: Math.min(Math.max(timer.CountDown.seconds, MIN_COUNTDOWN_SECONDS), MAX_COUNTDOWN_SECONDS) } };
}

function countWords({ words, puzzle }: Played): number {
  if (puzzle === undefined) return 0;
  return puzzle.mode === "WordSearch" ? words.length : puzzle.board.entries.length;
}

/** Base::new. */
export function createBase(args: InitFromRawArgs<RawData>, random: Random = pageRandom): Base {
  const content = unwrapJi(args.raw.content);
  const { language, text: topic } = content.topic;
  const played = content.assess_review === undefined ? savedPlay(content) : dealtPlay(content, assessReviewDealFromUrl());
  const { instructions, feedback, backgrounds } = content.base;
  // A crossword that is played as a word search gets the line of a word search.
  // An empty text was deleted by the teacher; one that was never written (null) gets the default.
  const isOwnText = instructions.text !== null && played.mode === content.mode;
  const shownInstructions = instructions.text === "" ? { ...instructions, text: null } : instructions;
  const { playPhase } = args;
  const base: Base = {
    moduleId: args.moduleId,
    stableModuleId: args.stableModuleId,
    themeId: args.themeId,
    backgrounds,
    instructions: shownInstructions,
    banner: isOwnText ? (instructions.text ?? "") : defaultInstructions(played.mode, topic, language),
    endFeedback: feedback,
    feedback: createMutable<ModuleAssist | ModuleAssistUi | null>(null),
    playPhase,
    source: args.source,
    language,
    strings: playerStrings(language),
    settings: { ...content.play_settings, timer: clampTimer(content.play_settings.timer) },
    words: played.words,
    puzzle: played.puzzle,
    total: countWords(played),
    random,
    best: undefined,
    isReported: false,
    isFirstPlay: true,
    game: createMutable<Game | undefined>(undefined),
    playing: createMutable<string | undefined>(undefined),
    sound: undefined,
    waitingSounds: [],
    getModuleAssist: () => shownInstructions,
    handleModuleAssistEnded: (type) => {
      if (type === "Feedback") setPlayPhase(playPhase, { Ending: "Next" });
    },
    // The JIG player's own Previous and Next: a finished attempt is reported first, so leaving from the score card counts.
    handleNavigation: (message) => {
      if (message !== "Next" && message !== "Previous") return;
      report(base);
      postToJigPlayer(message);
    },
    // The module draws its own timer.
    getModuleConfig: () => ({ navigation_handler: "Module", timer: null }),
  };
  newGame(base);
  return base;
}

export const isPlayable = ({ total }: Base): boolean => total > 0;

/**
 * An attempt, the first one and after Play again: the same puzzle from the start. After Done, where the JIG player did not
 * move on, the play goes on.
 */
export function newGame(base: Base): void {
  if (typeof base.playPhase.get() === "object") setPlayPhase(base.playPhase, "Playing");
  if (isPlayable(base) && base.puzzle !== undefined) base.game.set(createGame(base, base.puzzle));
}

export const wordById = ({ words }: Base, id: string): WordItem | undefined => words.find((word) => word.id === id);

/** counted_words, in order. */
function countedWords({ puzzle, words }: Base): string[] {
  return puzzle?.mode === "Crossword" ? puzzle.board.entries.map(({ wordId }) => wordId) : words.map(({ id }) => id);
}

export const clampU8 = (value: number): number => Math.min(value, U8_MAX);

/** record_attempt: whether it is the best one, and the best score now. */
export function recordAttempt(base: Base, { score, hints, found, hinted }: Attempt): { readonly isBest: boolean; readonly best: number } {
  const isBest = isBetter(score, clampU8(hints), base.best);
  if (isBest) {
    const words = countedWords(base).map((word_id) => ({ word_id, found: found.includes(word_id), hinted: hinted.includes(word_id) }));
    base.best = { score, found: clampU8(found.length), hints: clampU8(hints), words };
  }
  return { isBest, best: base.best?.score ?? score };
}

/** Done: the report, then the feedback or the next activity. */
export function finish(base: Base): void {
  report(base);
  if (moduleAssistHasContent(base.endFeedback)) base.feedback.set(base.endFeedback);
  else setPlayPhase(base.playPhase, { Ending: "Next" });
}

/**
 * The best attempt and its points, once per visit: the JIG player adds up every report it gets. Without a finished attempt
 * nothing is sent, since a report without a score would count as 0 of 1.
 */
export function report(base: Base): void {
  const { best, total } = base;
  if (best === undefined || base.isReported) return;
  base.isReported = true;
  postToJigPlayer({
    AddCodeSessionInfo: {
      WordPuzzles: {
        stable_module_id: base.stableModuleId,
        best_score: best.score,
        words_total: clampU8(total),
        best_words_found: best.found,
        hints_used_on_best: best.hints,
        best_words: [...best.words],
      },
    },
  });
  const earned = points(best.score, total);
  if (earned > 0) postToJigPlayer({ AddPoints: earned });
}

/** can_play: the clock runs once the play has started; with forced data, as in the editor's preview, in PreStart too. */
export function canPlay({ source }: Base, phase: ModulePlayPhase): boolean {
  return phase === "Playing" || (phase === "PreStart" && source !== "Load");
}

/** play_audio: in place of what plays now. `id` is the word whose speaker shows as playing. */
export function playAudio(base: Base, audio: Audio, id: string | undefined): void {
  base.waitingSounds = [];
  base.sound?.handle.drop();
  const { handle, ended } = audioMixer.playUntilEnded(audioPathLib(audio));
  const sound = { handle, id };
  base.sound = sound;
  base.playing.set(id);
  void ended.then((outcome) => {
    if (outcome === "dropped" || base.sound !== sound) return;
    handle.drop();
    base.sound = undefined;
    base.playing.set(undefined);
    playInTurn(base, base.waitingSounds);
  });
}

/** The sounds of found words, one after the other. They wait for the sound of another word only. */
export function playInTurn(base: Base, sounds: readonly WordSound[]): void {
  if (base.sound?.id !== undefined) {
    base.waitingSounds = [...base.waitingSounds, ...sounds];
    return;
  }
  const [first, ...rest] = sounds;
  if (first === undefined) return;
  playAudio(base, first.audio, first.id);
  base.waitingSounds = rest;
}

/** play_instructions */
export function playInstructions(base: Base): void {
  const { audio } = base.instructions;
  if (audio !== null) playAudio(base, audio, undefined);
}
