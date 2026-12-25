// The deck of a Card Quiz game and the round on the page.
//
// Owns: entry/module/card-quiz/play/src/base/game/state.rs; Game::new is createGame of actions.ts, because it deals the
// first round. Draw order (lib/random): the deck, then for every round the wrong choices and the order of the choices.
// Consumers: actions.ts, game.tsx, ../state.ts. Cases: state.test.ts.
import type { CardPair, CardsCard } from "../../../../../../contract/index";
import type { AsyncLoader } from "../../../../../../lib/async-loader";
import { index, unwrapJi } from "../../../../../../lib/crash";
import type { Mutable } from "../../../../../../lib/mutable";
import { createMutable } from "../../../../../../lib/mutable";
import { subtractOne } from "../../../../../../lib/overflow";
import type { Random } from "../../../../../../lib/random";
import { answerKey } from "../../../../../groups/cards/play/assess-review";
import type { Side } from "../../../../../groups/cards/lookup";
import type { AudioSlot } from "../../../../../shell/play/audio-slot";
import type { Base } from "../state";

/** A pair and its place in the module. */
export interface CardPairId {
  readonly pair: CardPair;
  readonly pairId: number;
}

export interface CardId {
  readonly card: CardsCard;
  readonly pairId: number;
}

export type CurrentPhase = "Waiting" | { readonly correct: number } | { readonly wrong: number };

/** Current: one round. */
export interface Round {
  readonly target: CardId;
  /** The choices, the right one among them, in the order of the page. */
  readonly others: readonly CardId[];
  /** The pairs of the wrong answers so far. */
  readonly incorrectChoices: number[];
  /** The target's side; the choices show the other one. */
  readonly side: Side;
  readonly phase: Mutable<CurrentPhase>;
}

export interface Game {
  readonly base: Base;
  /** The one sound of the game. */
  readonly audio: AudioSlot;
  /** What follows a right answer. */
  readonly transition: AsyncLoader;
  readonly random: Random;
  /** The targets still to come, the next one last. */
  remaining: CardPairId[];
  used: CardPairId[];
  readonly current: Mutable<Round | undefined>;
  roundsPlayed: number;
}

/**
 * Current::new: takes the next target off the deck.
 * Legacy behavior: entry/module/card-quiz/play/src/base/game/state.rs:127-134 (PB-Q-card-quiz-29): the wrong choices of an
 * ordinary game are from the whole deck, also the pairs that were targets before.
 */
export function createRound(game: Game): Round {
  const { rawPairs, settings, dealt } = game.base;
  const { random, remaining, used } = game;
  const amount = Math.min(settings.n_choices, rawPairs.length);
  const target = unwrapJi(remaining.pop());

  let others: CardPairId[];
  if (dealt === undefined) {
    others = random.shuffle([...remaining, ...used]);
  } else {
    // Assess & Review JIGs: from every pair of the module, but never one with the same answer as the target.
    const targetAnswer = answerKey(index(rawPairs, target.pairId));
    others = rawPairs
      .map((pair, pairId): CardPairId => ({ pair, pairId }))
      .filter(({ pair, pairId }) => pairId !== target.pairId && (targetAnswer === undefined || answerKey(pair) !== targetAnswer));
    random.shuffle(others);
  }
  // Legacy behavior: entry/module/card-quiz/play/src/base/game/state.rs:125, 133 (PB-C10-cardquiz-nchoices0): with a stored
  // number of 0, every pair is a choice; the local build crashes.
  others = random.shuffle([...others.slice(0, subtractOne(amount)), target]);
  used.push(target);

  const [targetSide, otherSide] = settings.swap ? ([1, 0] as const) : ([0, 1] as const);
  return {
    target: { card: target.pair[targetSide], pairId: target.pairId },
    others: others.map(({ pair, pairId }) => ({ card: pair[otherSide], pairId })),
    incorrectChoices: [],
    side: settings.swap ? "right" : "left",
    phase: createMutable<CurrentPhase>("Waiting"),
  };
}
