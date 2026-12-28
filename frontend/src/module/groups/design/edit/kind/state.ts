// Makes the editor state of a design kind for an editor URL.
//
// Owns: create_state of entry/module/<kind>/edit/src/state.rs, the same in every design kind, Tracing and Word Puzzles.
// Consumers: module/kinds/<kind>/edit/state.ts. Cases: state.test.ts.
import type { AssetId, ModuleId } from "../../../../../contract/index";
import { createEditState, type GenericState } from "../../../../shell/edit/entry/state";
import { createStateOpts, type BaseExt, type ModuleEditStrategy } from "../../../../shell/edit/entry/strategy";

/** The members of crate::debug that the shared files call. */
export interface EditDebug<RawData> {
  init(assetId: AssetId, moduleId: ModuleId): void;
  /** Read after init. */
  settings(): { readonly data: RawData | undefined; readonly skipSave: boolean; readonly skipLoadJig: boolean };
}

export function createState<RawData, Mode, Step, Base extends BaseExt<Step>>(
  strategy: ModuleEditStrategy<RawData, Mode, Step, Base>,
  debug: EditDebug<RawData>,
  assetId: AssetId,
  moduleId: ModuleId,
): GenericState<RawData, Mode, Step, Base> {
  debug.init(assetId, moduleId);
  const { data, skipSave, skipLoadJig } = debug.settings();
  return createEditState(strategy, {
    ...createStateOpts<RawData>(assetId, moduleId),
    forceRaw: data,
    isMainScrollable: false,
    skipSaveForDebug: skipSave,
    skipLoadJig,
  });
}
