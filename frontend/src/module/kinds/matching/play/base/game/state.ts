// A Matching game: the deck, the round on the board and how a round is dealt.
//
// Owns: entry/module/matching/play/src/base/game/state.rs. Draw order (lib/random): for every round the pairs, the top row
// and the bottom row; a dealt round draws only for its rows.
// Consumers: ./actions.ts, ./game.tsx, ./card. Cases: ../state.test.ts.
import type { CardsCard } from "../../../../../../contract/index";
import type { PlayOutcome } from "../../../../../../lib/audio";
import { createAsyncLoader, type AsyncLoader } from "../../../../../../lib/async-loader";
import { index } from "../../../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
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
  /** The sounds after a drop, and the wait before the next round. */
  readonly transition: AsyncLoader;
  /** The end of the sound of the card that was taken last. */
  cardSound: Promise<PlayOutcome> | undefined;
  /** In how many rounds each pair was, by its index in the module. */
  readonly timesShown: number[];
  readonly current: Mutable<Current | undefined>;
  roundsPlayed: number;
}

/** The game before its first round. */
export function createGameState(base: Base): Game {
  return {
    base,
    audio: createAudioSlot(),
    transition: createAsyncLoader(),
    cardSound: undefined,
    timesShown: base.rawPairs.map(() => 0),
    current: createMutable<Current | undefined>(undefined),
    roundsPlayed: 0,
  };
}

/** The pairs of the next round: the dealt ones, or those that were shown least so far. */
function dealRound({ base, timesShown }: Game): CardPairId[] {
  const shuffled = (): number[] => {
    const ids = base.random.shuffle([...timesShown.keys()]);
    ids.sort((a, b) => index(timesShown, a) - index(timesShown, b));
    return ids.slice(0, Math.max(base.settings.n_choices, 1));
  };
  return (base.dealtGroups?.shift() ?? shuffled()).map((id) => {
    timesShown[id] = index(timesShown, id) + 1;
    const [left, right] = index(base.rawPairs, id);
    return { left, right, id };
  });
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
