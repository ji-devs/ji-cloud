// A Card Quiz game for the tests of the player.
//
// Owns: test helpers only. Consumers: the tests of module/kinds/card-quiz/play. Cases: none of its own.
import type { Audio, CardPair, CardQuizPlayerSettings, ModuleAssist } from "../../../../../contract/index";
import { ASSESS_REVIEW_DEAL_PARAM, ASSESS_REVIEW_SEED_PARAM } from "../../../../../contract/index";
import { newCardsBaseContent } from "../../../../../lib/module-body/cards";
import { defaultCardQuizPlayerSettings } from "../../../../../lib/module-body/card-quiz";
import { createMutable } from "../../../../../lib/mutable";
import { createRandom, type Random } from "../../../../../lib/random";
import type { ModulePlayPhase } from "../../../../shell/play/entry/state";
import type { CardId, Game } from "./game/state";
import { createBase, type Base } from "./state";

export const JIG = "00000000-0000-4000-8000-0000000000a0";
export const questionId = (n: number): string => `00000000-0000-4000-8000-0000000001${String(n).padStart(2, "0")}`;

/** The text of a card; "image" for a picture. */
export const textOf = ({ card }: CardId): string => ("Text" in card.card_content ? card.card_content.Text : "image");

/** The address the JIG player gives a module that was dealt these questions; none is an ordinary play. */
export function setDeal(...questions: string[]): void {
  window.history.replaceState(null, "", questions.length === 0 ? "/" : `/?${ASSESS_REVIEW_DEAL_PARAM}=${questions.join(",")}&${ASSESS_REVIEW_SEED_PARAM}=1`);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

export interface GameOptions {
  /** Pair n has the texts "a<n>" and "b<n>". */
  readonly count?: number;
  readonly audio?: Audio | null;
  /** The texts of the second cards instead. */
  readonly answers?: readonly string[];
  readonly settings?: Partial<CardQuizPlayerSettings>;
  readonly feedback?: ModuleAssist;
  readonly instructions?: ModuleAssist;
  /** Gives every pair its question id. */
  readonly withQuestions?: boolean;
  readonly random?: Random;
}

/** Without `random`, nothing moves: a draw just below 1 swaps each element with itself. The last pair is asked first. */
export function createTestGame(options: GameOptions = {}): { base: Base; game: Game } {
  const { base } = createTestBase(options);
  const phase = base.phase.get();
  if (phase.kind !== "Playing") throw new Error(`the phase is ${phase.kind}`);
  return { base, game: phase.game };
}

/** Also of a module that has nothing to play. */
export function createTestBase(options: GameOptions = {}): { base: Base } {
  const count = options.answers?.length ?? options.count ?? 4;
  const audio = options.audio ?? null;
  const pairs = Array.from({ length: count }, (_, n): CardPair => [
    { audio, card_content: { Text: `a${n}` } },
    { audio, card_content: { Text: options.answers?.[n] ?? `b${n}` } },
  ]);
  const base = createBase(
    {
      assetId: { jigId: JIG },
      moduleId: JIG,
      stableModuleId: JIG,
      asset: { jig: { id: JIG } } as never,
      raw: {
        content: {
          base: {
            ...newCardsBaseContent("Synonyms", "Chalkboard"),
            pairs,
            ...(options.feedback === undefined ? {} : { feedback: options.feedback }),
            ...(options.instructions === undefined ? {} : { instructions: options.instructions }),
            ...(options.withQuestions === true ? { question_ids: pairs.map((_, n) => questionId(n)) } : {}),
          },
          player_settings: { ...defaultCardQuizPlayerSettings(), ...options.settings },
        },
      },
      source: "Load",
      themeId: "Chalkboard",
      playPhase: createMutable<ModulePlayPhase>("Init"),
    },
    options.random ?? createRandom(() => 1 - Number.EPSILON),
  );
  return { base };
}
