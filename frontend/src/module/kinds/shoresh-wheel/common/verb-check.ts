// A verb to make on the Shoresh wheel: the student turns to the person and the tense, and checks.
//
// Two points on the first try, one on the second. After the last allowed try the wheel shows the answer.
// Consumers: ./verb-panel.tsx, the games. Cases: ../make-the-verb/make-the-verb.test.tsx.
import type { Tense } from "../../../../contract/index";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import type { Random } from "../../../../lib/random";
import { createSoundPlayer, rightSound, wrongSound, type SoundPlayer } from "../../../groups/wheel/alef-bet/sound-player";
import { conjugate, textOf, type Verb } from "../verbs/conjugate";
import { createVerbWheel, placeNow, placesWithVerb, spinToAny, turnToPlace, verbNow, type VerbPlace, type VerbWheel } from "../wheel/state";
import type { VerbQuestion } from "./questions";

const POINTS = [2, 1] as const;
export const MAX_VERB_POINTS = POINTS[0];

/** `Shown`: out of tries, so the wheel shows the answer. */
type Answer = "Open" | "Wrong" | "Right" | "Shown";

export interface VerbAsked {
  readonly question: VerbQuestion;
  readonly answer: Answer;
  readonly misses: number;
}

export interface VerbCheck {
  readonly wheel: VerbWheel;
  readonly asked: Mutable<VerbAsked>;
  readonly tries: number | null;
  readonly random: Random;
  readonly player: SoundPlayer;
  readonly isLive: () => boolean;
  /** The verb is right, or shown after the last try. */
  readonly onAnswer: (points: number, mistakes: number) => void;
}

export interface VerbCheckOptions extends Pick<VerbCheck, "tries" | "random" | "isLive" | "onAnswer"> {
  readonly first: VerbQuestion;
  readonly tenses: readonly Tense[];
  readonly showEnglish: boolean;
  readonly start: VerbPlace | undefined;
}

export function createVerbCheck({ first, tenses, showEnglish, start, tries, random, isLive, onAnswer }: VerbCheckOptions): VerbCheck {
  const onSettled = (): void => {
    const now = check.asked.get();
    if (now.answer === "Wrong") check.asked.set({ ...now, answer: "Open" });
  };
  const check: VerbCheck = {
    wheel: createVerbWheel({ tenses, source: first, showEnglish, start, onSettled }),
    asked: createMutable<VerbAsked>({ question: first, answer: "Open", misses: 0 }),
    tries,
    random,
    player: createSoundPlayer(),
    isLive,
    onAnswer,
  };
  return check;
}

export const verbOf = ({ root, binyan, person, tense }: VerbQuestion): Verb => conjugate(root, binyan, person, tense);

/** For the teacher's report: the verb the student made, which can be another "you" than the game had in mind, or the one that was shown. */
export function labelOf({ asked, wheel }: VerbCheck): string {
  const { question, answer } = asked.get();
  const verb = verbOf(answer === "Right" ? { ...question, ...placeNow(wheel) } : question);
  return `${textOf(verb)} · ${verb.english}`;
}

export const isOpen = ({ answer }: VerbAsked): boolean => answer === "Open" || answer === "Wrong";
export const canTurn = ({ asked, isLive }: VerbCheck): boolean => isLive() && isOpen(asked.get());
/** What the question gives when it is right now. */
export const pointsFor = ({ misses }: VerbAsked): number => POINTS[misses] ?? 0;

/** English has one "you" and one "they" where Hebrew has more, so each verb with the English that was asked for is right. */
function isRight({ wheel, asked }: VerbCheck, made: Verb): boolean {
  const wanted = verbOf(asked.get().question);
  return made.words.length > 0 && (textOf(made) === textOf(wanted) || (wheel.showEnglish && made.english === wanted.english));
}

const isAnswer = (check: VerbCheck, { person, tense }: VerbPlace): boolean => isRight(check, verbOf({ ...check.asked.get().question, person, tense }));

/** The wheel changes to the root of `question`, and turns away when it stands on the answer. */
export function ask(check: VerbCheck, question: VerbQuestion): void {
  const { wheel, asked, random } = check;
  asked.set({ question, answer: "Open", misses: 0 });
  wheel.source.set(question);
  if (!isAnswer(check, placeNow(wheel))) return;
  const other = random.choose(placesWithVerb(wheel).filter((place) => !isAnswer(check, place)));
  if (other !== undefined) turnToPlace(wheel, other);
}

/** As `ask`, with a big spin first. */
export function askWithSpin(check: VerbCheck, question: VerbQuestion): void {
  check.asked.set({ question, answer: "Open", misses: 0 });
  check.wheel.source.set(question);
  spinToAny(check.wheel, check.random, (place) => !isAnswer(check, place), () => undefined);
}

/** `Check` */
export function checkVerb(check: VerbCheck): void {
  const { wheel, asked, tries, player, onAnswer } = check;
  const now = asked.get();
  if (!canTurn(check) || wheel.turning.isMoving.get()) return;
  if (isRight(check, verbNow(wheel))) {
    asked.set({ ...now, answer: "Right" });
    onAnswer(pointsFor(now), now.misses);
    player.playInTurn([rightSound()]);
    return;
  }
  const misses = now.misses + 1;
  const isShown = tries !== null && misses >= tries;
  asked.set({ ...now, misses, answer: isShown ? "Shown" : "Wrong" });
  player.playInTurn([wrongSound()]);
  if (!isShown) return;
  onAnswer(0, misses);
  turnToPlace(wheel, now.question);
}
