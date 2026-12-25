// A Memory game for the tests of the player.
//
// Owns: test helpers only. Consumers: the tests of module/kinds/memory/play/base. Cases: none of its own.
import type { Audio, CardPair, MemoryPlayerSettings, ModuleAssist } from "../../../../../contract/index";
import { newCardsBaseContent } from "../../../../../lib/module-body/cards";
import { createMutable } from "../../../../../lib/mutable";
import { createRandom, type Random } from "../../../../../lib/random";
import type { ModulePlayPhase } from "../../../../shell/play/entry/state";
import { createBase, type Base } from "./state";

export const JIG = "00000000-0000-4000-8000-0000000000a0";
export const questionId = (n: number): string => `00000000-0000-4000-8000-0000000001${String(n).padStart(2, "0")}`;

/** Pair n has the texts "a<n>" and "b<n>". */
export function pairs(count: number, audio: Audio | null = null): CardPair[] {
  return Array.from({ length: count }, (_, n) => [
    { audio, card_content: { Text: `a${n}` } },
    { audio, card_content: { Text: `b${n}` } },
  ]);
}

export interface GameOptions {
  readonly count?: number;
  /** The texts of all pairs instead, in the mode Synonyms. */
  readonly texts?: readonly (readonly [string, string])[];
  readonly audio?: Audio | null;
  readonly settings?: Partial<MemoryPlayerSettings>;
  readonly feedback?: ModuleAssist;
  readonly instructions?: ModuleAssist;
  readonly questionIds?: string[];
  readonly noShuffle?: boolean;
  readonly random?: Random;
}

/** Without `random`, nothing moves: a draw just below 1 swaps each element with itself. */
export function game(options: GameOptions = {}): Base {
  const base = newCardsBaseContent(options.texts === undefined ? "Lettering" : "Synonyms", "Chalkboard");
  const raw = {
    content: {
      base: {
        ...base,
        pairs: options.texts?.map(([a, b]): CardPair => [
          { audio: null, card_content: { Text: a } },
          { audio: null, card_content: { Text: b } },
        ]) ?? pairs(options.count ?? 3, options.audio ?? null),
        ...(options.feedback === undefined ? {} : { feedback: options.feedback }),
        ...(options.instructions === undefined ? {} : { instructions: options.instructions }),
        ...(options.questionIds === undefined ? {} : { question_ids: options.questionIds }),
      },
      player_settings: { time_limit: null, pairs_to_display: null, ...options.settings },
    },
  };
  return createBase(
    {
      assetId: { jigId: JIG },
      moduleId: JIG,
      stableModuleId: JIG,
      asset: { jig: { id: JIG } } as never,
      raw,
      source: "Load",
      themeId: "Chalkboard",
      playPhase: createMutable<ModulePlayPhase>("Init"),
    },
    options.random ?? createRandom(() => 1 - Number.EPSILON),
    options.noShuffle ?? false,
  );
}

export function texts(base: Base): string[] {
  return base.cards.map(({ card }) => ("Text" in card.card_content ? card.card_content.Text : ""));
}
