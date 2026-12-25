// A Flashcards game: the deck and the pair on the page.
//
// Owns: entry/module/flashcards/play/src/base/game/state.rs, and get_fresh_deck and get_current of its actions.rs.
// Consumers: ./actions.ts, ./game.tsx, ../state.ts. Cases: ../state.test.ts.
import type { CardPair, CardsCard } from "../../../../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../../../../lib/async-loader";
import { unwrapJi } from "../../../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import type { Random } from "../../../../../../lib/random";
import type { Side } from "../../../../../groups/cards/lookup";
import { createAudioSlot, type AudioSlot } from "../../../../../shell/play/audio-slot";
import type { Base } from "../state";

/** The pair on the page. */
export interface Current {
  /** Face up. */
  readonly card: CardsCard;
  readonly other: CardsCard;
  /** The side of `card`. */
  readonly side: Side;
}

export type Gate = "Waiting" | "Flipping" | "FinishingFlip";

export interface Game {
  readonly base: Base;
  /** The one sound of the game. */
  readonly audio: AudioSlot;
  readonly random: Random;
  /** The pairs still to come, the next one last. */
  deck: CardPair[];
  roundsPlayed: number;
  readonly current: Mutable<Current>;
  readonly gate: Mutable<Gate>;
  /** What follows a turned card. */
  readonly animation: AsyncLoader;
}

/** Game::new. Legacy behavior: entry/module/flashcards/play/src/base/game/state.rs:44 (PB-Q-flashcards-39): no pairs is a crash. */
export function createGame(base: Base, random: Random): Game {
  const deck = getFreshDeck(base, random);
  const current = unwrapJi(getCurrent(base, deck));
  return {
    base,
    audio: createAudioSlot(),
    random,
    deck,
    roundsPlayed: 0,
    current: createMutable(current),
    gate: createMutable<Gate>("Waiting"),
    animation: createAsyncLoader(),
  };
}

export function getFreshDeck(base: Base, random: Random): CardPair[] {
  return random.shuffle([...base.rawPairs]);
}

/** Takes the next pair off the deck. */
export function getCurrent({ settings }: Base, deck: CardPair[]): Current | undefined {
  const pair = deck.pop();
  if (pair === undefined) return undefined;
  const [left, right] = pair;
  return settings.swap ? { card: left, other: right, side: "left" } : { card: right, other: left, side: "right" };
}
