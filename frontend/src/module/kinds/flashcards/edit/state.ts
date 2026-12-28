// The Flashcards editor: the card editors' shared strategy with Flashcards' body, settings and debug fixture.
//
// Owns: entry/module/flashcards/edit/src/state.rs.
// Consumers: entries/module/flashcards/edit.
// Cases: state.test.tsx.
import type { AssetId, ModuleId } from "../../../../contract/index";
import { createCardsStrategy } from "../../../groups/cards/edit/kind/state";
import { createEditState, type GenericState } from "../../../shell/edit/entry/state";
import { createStateOpts } from "../../../shell/edit/entry/strategy";
import { startEditor } from "../../../shell/edit/kind/start";
import { flashcardsBody, type Mode, type RawData, type Step } from "../body";
import * as debug from "./debug";
import { MainSettings } from "./settings/main/main";
import { SidebarSettings } from "./settings/sidebar/sidebar";
import { createFlashcardsExtra, type Base, type FlashcardsExtra } from "./settings/state";

export const flashcardsEditStrategy = createCardsStrategy<RawData, FlashcardsExtra>({
  body: flashcardsBody,
  printLayout: "double",
  hasFeedback: true,
  scored: false,
  debug: debug.settings,
  createExtra: createFlashcardsExtra,
  MainSettings,
  SidebarSettings,
});

export function createState(assetId: AssetId, moduleId: ModuleId): GenericState<RawData, Mode, Step, Base> {
  debug.init(assetId);
  const { data, skipSave, skipLoadJig } = debug.settings();
  return createEditState(flashcardsEditStrategy, {
    ...createStateOpts<RawData>(assetId, moduleId),
    forceRaw: data,
    isMainScrollable: true,
    skipSaveForDebug: skipSave,
    skipLoadJig,
  });
}

/** The bundle's start (lib.rs main_js). */
export function startFlashcardsEdit(): Promise<void> {
  return startEditor({ kind: "Flashcards", createState });
}
