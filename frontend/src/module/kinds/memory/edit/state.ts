// The Memory editor: the card editors' shared strategy with Memory's body, settings and debug fixture.
//
// Owns: entry/module/memory/edit/src/state.rs.
// Consumers: entries/module/memory/edit.
// Cases: state.test.ts.
import type { AssetId, ModuleId } from "../../../../contract/index";
import { createCardsStrategy } from "../../../groups/cards/edit/kind/state";
import { createEditState, type GenericState } from "../../../shell/edit/entry/state";
import { createStateOpts } from "../../../shell/edit/entry/strategy";
import { startEditor } from "../../../shell/edit/kind/start";
import { memoryBody, type Mode, type RawData, type Step } from "../body";
import * as debug from "./debug";
import { MainSettings } from "./settings/main/main";
import { SidebarSettings } from "./settings/sidebar/sidebar";
import { createMemoryExtra, type Base, type MemoryExtra } from "./settings/state";

export const memoryEditStrategy = createCardsStrategy<RawData, MemoryExtra>({
  body: memoryBody,
  printLayout: "single",
  hasFeedback: true,
  scored: false,
  debug: debug.settings,
  createExtra: createMemoryExtra,
  MainSettings,
  SidebarSettings,
});

export function createState(assetId: AssetId, moduleId: ModuleId): GenericState<RawData, Mode, Step, Base> {
  debug.init(assetId);
  const { data, skipSave, skipLoadJig } = debug.settings();
  return createEditState(memoryEditStrategy, {
    ...createStateOpts<RawData>(assetId, moduleId),
    forceRaw: data,
    isMainScrollable: true,
    skipSaveForDebug: skipSave,
    skipLoadJig,
  });
}

/** The bundle's start (lib.rs main_js). */
export function startMemoryEdit(): Promise<void> {
  return startEditor({ kind: "Memory", createState });
}
