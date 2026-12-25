// The Card Quiz editor: the card editors' shared strategy with Card Quiz's body, settings and debug fixture.
//
// Owns: entry/module/card-quiz/edit/src/state.rs.
// Consumers: entries/module/card-quiz/edit.
// Cases: state.test.tsx.
import type { AssetId, ModuleId } from "../../../../contract/index";
import { createCardsStrategy } from "../../../groups/cards/edit/kind/state";
import { createRoundsExtra, type RoundsExtra } from "../../../groups/cards/edit/kind/settings/state";
import type { CardsBase } from "../../../groups/cards/edit/state";
import { createEditState, type GenericState } from "../../../shell/edit/entry/state";
import { createStateOpts } from "../../../shell/edit/entry/strategy";
import { startEditor } from "../../../shell/edit/kind/start";
import { cardQuizBody, type Mode, type RawData, type Step } from "../body";
import { DEFAULT_TIME_LIMIT } from "../config";
import * as debug from "./debug";
import { MainSettings } from "./settings/main/main";
import { SidebarSettings } from "./settings/sidebar/sidebar";

export type Base = CardsBase<RawData, RoundsExtra>;

export const cardQuizEditStrategy = createCardsStrategy<RawData, RoundsExtra>({
  body: cardQuizBody,
  printLayout: "single",
  hasFeedback: true,
  scored: true,
  debug: debug.settings,
  createExtra: (raw) => createRoundsExtra(raw, DEFAULT_TIME_LIMIT),
  MainSettings,
  SidebarSettings,
});

export function createState(assetId: AssetId, moduleId: ModuleId): GenericState<RawData, Mode, Step, Base> {
  debug.init(assetId);
  const { data, skipSave, skipLoadJig } = debug.settings();
  return createEditState(cardQuizEditStrategy, {
    ...createStateOpts<RawData>(assetId, moduleId),
    forceRaw: data,
    isMainScrollable: true,
    skipSaveForDebug: skipSave,
    skipLoadJig,
  });
}

/** The bundle's start (lib.rs main_js). */
export function startCardQuizEdit(): Promise<void> {
  return startEditor({ kind: "CardQuiz", createState });
}
