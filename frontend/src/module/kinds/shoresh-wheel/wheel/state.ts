// The Shoresh wheel of a game: the persons on its ring, the tenses on its star, and the root and binyan it makes verbs of.
//
// Consumers: ./shoresh-wheel.tsx, the games, ../edit. Cases: the tests of the games.
import type { Binyan, Tense } from "../../../../contract/index";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import type { Random } from "../../../../lib/random";
import { createTurning, ringIndex, ringIndexSignal, spinTo, starIndex, starIndexSignal, turnTo, type Turning } from "../../../systems/wheel/turning";
import { conjugate, PERSONS, TENSE_LIST, type Verb } from "../verbs/conjugate";
import type { Root } from "../verbs/roots";

const NEXT_VERB_MS = 600;
const TIPS = 6;

export interface VerbPlace {
  /** A place in PERSONS. */
  readonly person: number;
  readonly tense: Tense;
}

export interface VerbSource {
  readonly root: Root;
  readonly binyan: Binyan;
}

export interface VerbWheel {
  readonly turning: Turning;
  /** By the tips of the star, clockwise from the top. */
  readonly tenses: readonly Tense[];
  readonly source: Mutable<VerbSource>;
  readonly showEnglish: boolean;
  /** Runs when a turn of the game itself ends. */
  gameTurn: (() => void) | undefined;
}

export interface VerbWheelOptions {
  /** The chosen ones; empty means all. */
  readonly tenses: readonly Tense[];
  readonly source: VerbSource;
  readonly showEnglish: boolean;
  /** Where it stands at first. */
  readonly start?: VerbPlace | undefined;
  /** The student turned the wheel. */
  readonly onSettled?: () => void;
}

/** The six tips: the chosen tenses from the top to the left, as Hebrew is read, going round again until every tip has one. */
function starTenses(chosen: readonly Tense[]): readonly Tense[] {
  const tenses = TENSE_LIST.filter((tense) => chosen.length === 0 || chosen.includes(tense));
  return Array.from({ length: TIPS }, (_, tip) => tenses[((TIPS - tip) % TIPS) % tenses.length] ?? "Past");
}

export function createVerbWheel({ tenses, source, showEnglish, start, onSettled }: VerbWheelOptions): VerbWheel {
  const settle = (): void => {
    const after = wheel.gameTurn;
    wheel.gameTurn = undefined;
    if (after === undefined) onSettled?.();
    else after();
  };
  const wheel: VerbWheel = {
    turning: createTurning({ ringSize: PERSONS.length, starSize: TIPS, onSettled: settle }),
    tenses: starTenses(tenses),
    source: createMutable(source),
    showEnglish,
    gameTurn: undefined,
  };
  if (start !== undefined) standOn(wheel, start);
  return wheel;
}

/** At once. A tense that is not on the star leaves that as it is. */
export function standOn({ turning, tenses }: VerbWheel, { person, tense }: VerbPlace): void {
  turning.ring.set(person);
  turning.star.set(Math.max(0, tenses.indexOf(tense)));
}

export const placeNow = ({ turning, tenses }: VerbWheel): VerbPlace => ({ person: ringIndex(turning), tense: tenses[starIndex(turning)] ?? "Past" });
/** Reactive. */
export const currentPlace = ({ turning, tenses }: VerbWheel): VerbPlace => ({ person: ringIndexSignal(turning), tense: tenses[starIndexSignal(turning)] ?? "Past" });

const verbAt = ({ root, binyan }: VerbSource, { person, tense }: VerbPlace): Verb => conjugate(root, binyan, person, tense);
export const verbNow = (wheel: VerbWheel): Verb => verbAt(wheel.source.get(), placeNow(wheel));
/** Reactive. */
export const currentVerb = (wheel: VerbWheel): Verb => verbAt(wheel.source.signal(), currentPlace(wheel));

/** Every place where the wheel shows a verb. */
export const placesWithVerb = ({ tenses, source }: VerbWheel): readonly VerbPlace[] =>
  [...new Set(tenses)].flatMap((tense) => PERSONS.map((_person, person) => ({ person, tense })).filter((place) => verbAt(source.get(), place).words.length > 0));

/** The tip with `tense` that is closest, since a star of few tenses has it more than once. */
function tipOf({ turning, tenses }: VerbWheel, tense: Tense): number {
  const now = starIndex(turning);
  const distance = (tip: number): number => Math.min(Math.abs(tip - now), TIPS - Math.abs(tip - now));
  const tips = tenses.flatMap((each, tip) => (each === tense ? [tip] : []));
  return tips.sort((a, b) => distance(a) - distance(b))[0] ?? now;
}

/** The game turns the wheel; `after` runs once it is there. */
export function turnToPlace(wheel: VerbWheel, { person, tense }: VerbPlace, after: () => void = () => undefined): void {
  wheel.gameTurn = after;
  turnTo(wheel.turning, { ring: person, star: tipOf(wheel, tense) }, NEXT_VERB_MS);
}

/** A big spin to another verb. `after` undefined: it counts as a turn of the student's. */
export function spinToAny(wheel: VerbWheel, random: Random, isAllowed: (place: VerbPlace) => boolean = () => true, after?: () => void): void {
  if (wheel.turning.isSpinning.get()) return;
  const now = placeNow(wheel);
  const place = random.choose(placesWithVerb(wheel).filter((each) => isAllowed(each) && (each.person !== now.person || each.tense !== now.tense)));
  if (place === undefined) return;
  wheel.gameTurn = after;
  spinTo(wheel.turning, place.person, tipOf(wheel, place.tense));
}
