// The state of a Memory game: the pairs it plays, the shuffled cards, what is turned over and what is found.
//
// Owns: entry/module/memory/play/src/base/state.rs. Draw order (lib/random): the pairs, then the cards; the pairs
// also in the debug fixture and when all of them are played.
// Consumers: base.tsx, index.ts and everything below base/. Cases: state.test.ts.
import type { Background, CardsMode, MemoryPlayerSettings, ModuleAssist, ModuleAssistUi, ModuleId, StableModuleId, ThemeId } from "../../../../../contract/index";
import { index, unwrapJi } from "../../../../../lib/crash";
import { MAX_LIST_WORDS } from "../../../../../lib/module-body/cards";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import { random as pageRandom, type Random } from "../../../../../lib/random";
import { dealtPairIndices } from "../../../../groups/cards/play/assess-review";
import { isSameCard } from "../../../../groups/cards/play/same-card";
import { createAudioSlot, type AudioSlot } from "../../../../shell/play/audio-slot";
import { DEFAULT_MODULE_CONFIG, setPlayPhase, type InitFromRawArgs, type ModulePlayPhase, type PlayBase } from "../../../../shell/play/entry/state";
import type { RawData } from "../../body";
import { settings as debugSettings } from "../debug";
import { createCardState, type CardState } from "./card/state";

/** The ids of the cards turned over, at most two: FlipState::None, One(id), Two(id_1, id_2). */
export type FlipState = readonly [] | readonly [number] | readonly [number, number];

/** The shortest time between the board appearing and the game ending. */
export const ENDED_THROTTLE_MS = 1000;

export interface Base extends PlayBase {
  /** The one sound of the game. */
  readonly audio: AudioSlot;
  readonly mode: CardsMode;
  /** The partner's id, by card id; exchangePartners changes it. */
  readonly pairLookup: number[];
  /** In the order of the board. */
  readonly cards: readonly CardState[];
  readonly themeId: ThemeId;
  readonly background: Background | null;
  readonly flipState: Mutable<FlipState>;
  readonly foundPairs: Mutable<readonly (readonly [number, number])[]>;
  readonly instructions: ModuleAssist;
  /** Shown when the game is over, before the player moves on. */
  readonly endFeedback: ModuleAssist;
  readonly feedback: Mutable<ModuleAssist | ModuleAssistUi | null>;
  readonly settings: MemoryPlayerSettings;
  readonly playPhase: Mutable<ModulePlayPhase>;
  readonly moduleId: ModuleId;
  readonly stableModuleId: StableModuleId;
  /** How many cards are flying. */
  readonly isAnimating: Mutable<number>;
}

/** Base::new. `noShuffle` keeps the cards in order, as the debug fixture asks. */
export function createBase(args: InitFromRawArgs<RawData>, random: Random = pageRandom, noShuffle: boolean = debugSettings().noShuffle): Base {
  const { base: content, player_settings: settings } = unwrapJi(args.raw.content);
  let pairs = [...content.pairs];
  let pairsToDisplay = settings.pairs_to_display;

  // An Assess & Review JIG plays exactly the pairs dealt to this module.
  const dealt = dealtPairIndices(content.question_ids ?? [], content.pairs);
  if (dealt !== undefined) {
    pairs = dealt.map((at) => index(content.pairs, at));
    pairsToDisplay = pairs.length;
  }

  // 0, which older activities can have, is no choice of a number.
  const maxPairs = Math.min(pairsToDisplay || pairs.length, pairs.length, MAX_LIST_WORDS);
  random.shuffle(pairs);
  const cards = pairs.slice(0, maxPairs).flatMap(([left, right], at) => [
    createCardState(left, at * 2, at * 2 + 1, "left"),
    createCardState(right, at * 2 + 1, at * 2, "right"),
  ]);
  const pairLookup = new Array<number>(maxPairs * 2).fill(0);
  for (const { id, otherId } of cards) pairLookup[id] = otherId;
  if (!noShuffle) random.shuffle(cards);

  const playPhase = args.playPhase;
  return {
    audio: createAudioSlot(),
    moduleId: args.moduleId,
    stableModuleId: args.stableModuleId,
    mode: content.mode,
    pairLookup,
    cards,
    themeId: args.themeId,
    background: content.background,
    flipState: createMutable<FlipState>([]),
    foundPairs: createMutable<readonly (readonly [number, number])[]>([]),
    instructions: content.instructions,
    endFeedback: content.feedback,
    feedback: createMutable<ModuleAssist | ModuleAssistUi | null>(null),
    settings,
    playPhase,
    isAnimating: createMutable(0),
    getModuleAssist: () => content.instructions,
    handleModuleAssistEnded: (type) => {
      if (type === "Feedback") setPlayPhase(playPhase, { Ending: "Next" });
    },
    play: () => {
      if (cards.length === 0) setPlayPhase(playPhase, { Ending: "Next" });
    },
    getModuleConfig: () => ({ ...DEFAULT_MODULE_CONFIG, timer: settings.time_limit }),
  };
}

export function partnerOf(state: Base, id: number): number {
  return index(state.pairLookup, id);
}

/**
 * Whether the two cards are a pair because one shows the same as the other's partner. The partners they leave behind then
 * become a pair.
 */
export function exchangePartners(state: Base, id1: number, id2: number): boolean {
  const [other1, other2] = [partnerOf(state, id1), partnerOf(state, id2)];
  if (!looksAlike(state, other1, id2) && !looksAlike(state, other2, id1)) return false;
  for (const [a, b] of [[id1, id2], [other1, other2]] as const) {
    state.pairLookup[a] = b;
    state.pairLookup[b] = a;
  }
  return true;
}

function looksAlike({ cards, mode }: Base, id1: number, id2: number): boolean {
  const [a, b] = [id1, id2].map((id) => cards.find((card) => card.id === id));
  // In Lettering the two sides show the same text in different letters.
  return a !== undefined && b !== undefined && (mode !== "Lettering" || a.side === b.side) && isSameCard(a.card, b.card);
}
