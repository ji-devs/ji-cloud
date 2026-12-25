// A Matching editor base over a real history, with every saved value.
//
// Owns: test helpers only. Consumers: the tests of module/kinds/matching/edit. Cases: none of its own.
import type { CardPair, CardsStep, MatchingPlayerSettings } from "../../../../contract/index";
import { newCardsBaseContent } from "../../../../lib/module-body/cards";
import { defaultMatchingPlayerSettings } from "../../../../lib/module-body/matching";
import { createMutable } from "../../../../lib/mutable";
import { NO_DEBUG_SETTINGS } from "../../../groups/cards/edit/debug";
import { createRoundsExtra } from "../../../groups/cards/edit/kind/settings/state";
import { createCardsBase } from "../../../groups/cards/edit/state";
import { createHistoryState } from "../../../shell/edit/history/state";
import { ASSET, JIG_ASSET, MODULE } from "../../../shell/edit/testing";
import type { Random } from "../../../../lib/random";
import { matchingBody, type RawData } from "../body";
import { DEFAULT_TIME_LIMIT } from "../config";
import type { Base } from "./settings/state";

export interface TestOptions {
  readonly count: number;
  readonly assessReview?: boolean;
  readonly settings?: Partial<MatchingPlayerSettings>;
  readonly random?: Random;
}

/** Pair n has the texts "a<n>" and "b<n>". */
export function createMatchingBase({ count, assessReview = false, settings, random }: TestOptions): { base: Base; saved: () => (MatchingPlayerSettings | undefined)[] } {
  const pairs = Array.from({ length: count }, (_, n): CardPair => [
    { audio: null, card_content: { Text: `a${n}` } },
    { audio: null, card_content: { Text: `b${n}` } },
  ]);
  const raw: RawData = { content: { player_settings: { ...defaultMatchingPlayerSettings(), ...settings }, base: { ...newCardsBaseContent("Opposites", "Chalkboard"), pairs } } };
  const saves: RawData[] = [];
  const history = createHistoryState(raw, (value) => saves.push(structuredClone(value)), () => undefined);
  const base = createCardsBase(
    {
      step: createMutable<CardsStep>("Three"),
      stepsCompleted: createMutable<ReadonlySet<CardsStep>>(new Set()),
      themeId: createMutable("Chalkboard"),
      assetId: { jigId: ASSET },
      moduleId: MODULE,
      asset: JIG_ASSET,
      raw,
      source: "Load",
      history,
      moduleKind: "Matching",
    },
    { asBody: matchingBody.asBody, extra: createRoundsExtra(raw, DEFAULT_TIME_LIMIT, random), debug: { ...NO_DEBUG_SETTINGS, assessReview } },
  );
  return { base, saved: () => saves.map((value) => value.content?.player_settings) };
}
