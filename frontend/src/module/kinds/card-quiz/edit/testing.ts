// Test help for the Card Quiz editor: a base over a real history, with the settings of every save.
//
// Consumers: the tests of kinds/card-quiz/edit.
import type { CardPair, CardQuizPlayerSettings, CardsStep } from "../../../../contract/index";
import { defaultCardQuizPlayerSettings } from "../../../../lib/module-body/card-quiz";
import { newCardsBaseContent } from "../../../../lib/module-body/cards";
import { createMutable } from "../../../../lib/mutable";
import { createRandom, type Random } from "../../../../lib/random";
import { NO_DEBUG_SETTINGS } from "../../../groups/cards/edit/debug";
import { createRoundsExtra } from "../../../groups/cards/edit/kind/settings/state";
import { createCardsBase } from "../../../groups/cards/edit/state";
import { createHistoryState } from "../../../shell/edit/history/state";
import { JIG_ASSET } from "../../../shell/edit/testing";
import { cardQuizBody, type RawData } from "../body";
import { DEFAULT_TIME_LIMIT } from "../config";
import type { Base } from "./state";

const JIG = "11111111-1111-1111-1111-111111111111";

export interface TestOptions {
  /** Pair n has the texts "a<n>" and "b<n>". */
  readonly pairs?: number;
  readonly settings?: Partial<CardQuizPlayerSettings>;
  readonly assessReview?: boolean;
  /** Without it nothing moves: a draw just below 1 swaps each element with itself. */
  readonly random?: Random;
}

export function createTestBase(options: TestOptions = {}): { base: Base; saved: CardQuizPlayerSettings[] } {
  const pairs = Array.from({ length: options.pairs ?? 4 }, (_, n): CardPair => [
    { audio: null, card_content: { Text: `a${n}` } },
    { audio: null, card_content: { Text: `b${n}` } },
  ]);
  const raw: RawData = {
    content: { player_settings: { ...defaultCardQuizPlayerSettings(), ...options.settings }, base: { ...newCardsBaseContent("Synonyms", "Chalkboard"), pairs } },
  };
  const saved: CardQuizPlayerSettings[] = [];
  const onSave = (value: RawData): void => {
    if (value.content !== null) saved.push({ ...value.content.player_settings });
  };
  const base = createCardsBase(
    {
      step: createMutable<CardsStep>("Three"),
      stepsCompleted: createMutable<ReadonlySet<CardsStep>>(new Set()),
      themeId: createMutable("Chalkboard"),
      assetId: { jigId: JIG },
      moduleId: JIG,
      asset: JIG_ASSET,
      raw,
      source: "Load",
      history: createHistoryState(raw, onSave, () => undefined),
      moduleKind: "CardQuiz",
    },
    {
      asBody: cardQuizBody.asBody,
      extra: createRoundsExtra(raw, DEFAULT_TIME_LIMIT, options.random ?? createRandom(() => 1 - Number.EPSILON)),
      debug: { ...NO_DEBUG_SETTINGS, assessReview: options.assessReview ?? false },
    },
  );
  return { base, saved };
}
