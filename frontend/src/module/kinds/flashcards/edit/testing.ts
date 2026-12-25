// Test help for the Flashcards editor: a base over a real history, with the settings of every save.
//
// Consumers: the tests of kinds/flashcards/edit.
import type { CardPair, FlashcardsPlayerSettings, CardsStep } from "../../../../contract/index";
import { defaultFlashcardsPlayerSettings } from "../../../../lib/module-body/flashcards";
import { newCardsBaseContent } from "../../../../lib/module-body/cards";
import { createMutable } from "../../../../lib/mutable";
import { NO_DEBUG_SETTINGS } from "../../../groups/cards/edit/debug";
import { createCardsBase } from "../../../groups/cards/edit/state";
import { createHistoryState } from "../../../shell/edit/history/state";
import { JIG_ASSET } from "../../../shell/edit/testing";
import { flashcardsBody, type RawData } from "../body";
import { createFlashcardsExtra, type Base } from "./settings/state";

const JIG = "11111111-1111-1111-1111-111111111111";

export interface TestOptions {
  /** Pair n has the texts "a<n>" and "b<n>". */
  readonly pairs?: number;
  readonly settings?: Partial<FlashcardsPlayerSettings>;
  readonly assessReview?: boolean;
}

export function createTestBase(options: TestOptions = {}): { base: Base; saved: FlashcardsPlayerSettings[] } {
  const pairs = Array.from({ length: options.pairs ?? 4 }, (_, n): CardPair => [
    { audio: null, card_content: { Text: `a${n}` } },
    { audio: null, card_content: { Text: `b${n}` } },
  ]);
  const raw: RawData = {
    content: { player_settings: { ...defaultFlashcardsPlayerSettings(), ...options.settings }, base: { ...newCardsBaseContent("Synonyms", "Chalkboard"), pairs } },
  };
  const saved: FlashcardsPlayerSettings[] = [];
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
      moduleKind: "Flashcards",
    },
    {
      asBody: flashcardsBody.asBody,
      extra: createFlashcardsExtra(raw),
      debug: { ...NO_DEBUG_SETTINGS, assessReview: options.assessReview ?? false },
    },
  );
  return { base, saved };
}
