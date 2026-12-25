// Test help for the card editors: a base over a real history, with everything that was saved.
//
// Consumers: the tests of groups/cards/edit and kinds/memory/edit.
import type { CardPair, CardsMode, CardsStep, MemoryModuleData } from "../../../../contract/index";
import { newCardsBaseContent } from "../../../../lib/module-body/cards";
import { defaultMemoryPlayerSettings, memoryBodyExt } from "../../../../lib/module-body/memory";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { createHistoryState, type HistoryState } from "../../../shell/edit/history/state";
import { JIG_ASSET } from "../../../shell/edit/testing";
import { NO_DEBUG_SETTINGS } from "./debug";
import { createCardsBase, type CardsBase } from "./state";

export const JIG = "11111111-1111-1111-1111-111111111111";
export const MODULE = "22222222-2222-2222-2222-222222222222";

export function textPair(left: string, right: string): CardPair {
  return [
    { audio: null, card_content: { Text: left } },
    { audio: null, card_content: { Text: right } },
  ];
}

export interface TestBase<Extra> {
  readonly base: CardsBase<MemoryModuleData, Extra>;
  readonly step: Mutable<CardsStep>;
  readonly history: HistoryState<MemoryModuleData>;
  /** Every saved value, oldest first. */
  readonly saves: MemoryModuleData[];
  /** The pairs of the last save. */
  savedPairs(): CardPair[] | undefined;
}

export interface TestBaseOptions {
  mode?: CardsMode;
  pairs?: CardPair[];
  step?: CardsStep;
  assessReview?: boolean;
  /** Also gets every saved value: the shell's own save, for a test of its request. */
  save?: (raw: MemoryModuleData) => void;
}

export function createTestBase<Extra>(options: TestBaseOptions, createExtra: (raw: MemoryModuleData) => Extra): TestBase<Extra> {
  const { mode = "Synonyms", pairs = [], step: firstStep = "One", assessReview = false } = options;
  const raw: MemoryModuleData = {
    content: { player_settings: defaultMemoryPlayerSettings(), base: { ...newCardsBaseContent(mode, "Chalkboard"), pairs } },
  };
  const saves: MemoryModuleData[] = [];
  const onSave = (value: MemoryModuleData): void => {
    saves.push(structuredClone(value));
    options.save?.(value);
  };
  const history = createHistoryState(raw, onSave, () => undefined);
  const step = createMutable(firstStep);
  const base = createCardsBase(
    {
      step,
      stepsCompleted: createMutable<ReadonlySet<CardsStep>>(new Set()),
      themeId: createMutable("Chalkboard"),
      assetId: { jigId: JIG },
      moduleId: MODULE,
      asset: JIG_ASSET,
      raw,
      source: "Load",
      history,
      moduleKind: "Memory",
    },
    { asBody: memoryBodyExt.asBody, extra: createExtra(raw), debug: { ...NO_DEBUG_SETTINGS, assessReview } },
  );
  return { base, step, history, saves, savedPairs: () => saves.at(-1)?.content?.base.pairs };
}
