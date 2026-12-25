// A Matching game for the tests of the player.
//
// Owns: test helpers only. Consumers: the tests of module/kinds/matching/play/base. Cases: none of its own.
import type { Audio, CardPair, MatchingPlayerSettings, ModuleAssist } from "../../../../../contract/index";
import { newCardsBaseContent } from "../../../../../lib/module-body/cards";
import { defaultMatchingPlayerSettings } from "../../../../../lib/module-body/matching";
import { createMutable } from "../../../../../lib/mutable";
import { createRandom, type Random } from "../../../../../lib/random";
import type { ModulePlayPhase } from "../../../../shell/play/entry/state";
import { createBase, type Base } from "./state";
import type { Game } from "./game/state";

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
  /** The texts of all pairs instead. */
  readonly texts?: readonly (readonly [string, string])[];
  readonly audio?: Audio | null;
  readonly settings?: Partial<MatchingPlayerSettings>;
  readonly feedback?: ModuleAssist;
  readonly instructions?: ModuleAssist;
  readonly questionIds?: string[];
  readonly random?: Random;
}

/** Without `random`, nothing moves: a draw just below 1 swaps each element with itself. */
export function play(options: GameOptions = {}): Base {
  const raw = {
    content: {
      base: {
        ...newCardsBaseContent("Lettering", "Chalkboard"),
        pairs: options.texts?.map(([a, b]): CardPair => [
          { audio: null, card_content: { Text: a } },
          { audio: null, card_content: { Text: b } },
        ]) ?? pairs(options.count ?? 3, options.audio ?? null),
        ...(options.feedback === undefined ? {} : { feedback: options.feedback }),
        ...(options.instructions === undefined ? {} : { instructions: options.instructions }),
        ...(options.questionIds === undefined ? {} : { question_ids: options.questionIds }),
      },
      player_settings: { ...defaultMatchingPlayerSettings(), ...options.settings },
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
  );
}

export function gameOf(base: Base): Game {
  const phase = base.phase.get();
  if (phase.kind !== "Playing") throw new Error(`the phase is ${phase.kind}`);
  return phase.game;
}

/** The pairs of the round, in the order of each row. */
export function round(base: Base): { top: number[]; bottom: number[] } {
  const current = gameOf(base).current.get();
  return { top: current?.top.map(({ pairId }) => pairId) ?? [], bottom: current?.bottom.map(({ pairId }) => pairId) ?? [] };
}
