// A Matching game: the deck, the round on the board and how a round is dealt.
//
// Owns: entry/module/matching/play/src/base/game/state.rs. Draw order (lib/random): the deck, then for every round the
// other pairs, the round's pairs, the top row and the bottom row; a dealt round draws only for its rows.
// Consumers: ./actions.ts, ./game.tsx, ./card. Cases: ../state.test.ts.
import type { CardsCard } from "../../../../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../../../../lib/async-loader";
import { index, unwrapJi } from "../../../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import { subtractOne } from "../../../../../../lib/overflow";
import { questionId } from "../../../../../groups/cards/play/assess-review";
import { createAudioSlot, type AudioSlot } from "../../../../../shell/play/audio-slot";
import type { Base } from "../state";
import { createCardBottom, createCardTop, type CardBottom, type CardDrag, type CardTop } from "./card/state";

/** CardPairId: a pair and its index in the module. */
export interface CardPairId {
  readonly left: CardsCard;
  readonly right: CardsCard;
  readonly id: number;
}

/** The round on the board. */
export interface Current {
  readonly top: readonly CardTop[];
  readonly bottom: readonly CardBottom[];
  readonly drag: Mutable<CardDrag | undefined>;
}

export interface Game {
  readonly base: Base;
  /** The one sound of the game. */
  readonly audio: AudioSlot;
  /** The wait for the last sound. */
  readonly transition: AsyncLoader;
  /** The pairs that were not yet the target of a round since the last shuffle. */
  remaining: CardPairId[];
  /** The pairs that were. */
  used: CardPairId[];
  readonly current: Mutable<Current | undefined>;
  roundsPlayed: number;
}

/** The game before its first round. */
export function createGameState(base: Base): Game {
  return {
    base,
    audio: createAudioSlot(),
    transition: createAsyncLoader(),
    remaining: [],
    used: [],
    current: createMutable<Current | undefined>(undefined),
    roundsPlayed: 0,
  };
}

function dealRound({ base, remaining, used }: Game): CardPairId[] {
  const group = base.dealtGroups?.shift();
  if (group !== undefined) {
    // Legacy behavior: entry/module/matching/play/src/base/game/state.rs:85-91 (PB-Q-matching-38): more question ids than
    // pairs, and one of them dealt, is a crash.
    return group.map((id) => {
      const [left, right] = index(base.rawPairs, id);
      return { left, right, id };
    });
  }
  // Legacy behavior: entry/module/matching/play/src/base/game/state.rs:92-114 (PB-Q-matching-29): only one pair of a round
  // leaves the deck, so the others can come again.
  const { random } = base;
  const amount = Math.min(base.settings.n_choices, base.rawPairs.length);
  const target = unwrapJi(remaining.pop());
  // Legacy behavior: entry/module/matching/play/src/base/game/state.rs:102 (PB-Q-matching-31): with no cards a round,
  // `amount - 1` wraps and every other pair joins the target; the build with overflow checks crashes.
  const others = random.shuffle([...remaining, ...used]).slice(0, subtractOne(amount));
  others.push(target);
  random.shuffle(others);
  used.push(target);
  return others;
}

/** Current::new: deals a round and opens its report. */
export function createCurrent(game: Game): Current {
  const { base } = game;
  const pairs = dealRound(game);
  const top = base.random.shuffle(pairs.map((pair) => createCardTop(game, pair)));
  const bottom = base.random.shuffle(pairs.map((pair) => createCardBottom(game, pair)));
  base.playReport.rounds.push(
    new Map(
      top.map(({ pairId }) => {
        const question = questionId(base.questionIds, pairId);
        return [pairId, { failed_tries: 0, ...(question === undefined ? {} : { question_id: question }) }];
      }),
    ),
  );
  return { top, bottom, drag: createMutable<CardDrag | undefined>(undefined) };
}
