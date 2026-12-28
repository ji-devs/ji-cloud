// The player options of the two kinds whose debug fixture can also start the play without the button.
//
// Owns: the create_state of entry/module/drag-drop/play/src/state.rs and entry/module/matching/play/src/state.rs, which
// are the same.
// Differs from the other kinds: entry/module/drag-drop/play/src/state.rs:20 and entry/module/matching/play/src/state.rs:23
// set skip_play from the debug settings; no other kind does.
// Consumers: PlayKind.createOpts of module/kinds/drag-drop and module/kinds/matching. Cases: router.test.tsx.
import type { AssetId, ModuleId } from "../../../../contract/index";
import type { StateOpts } from "../entry/state";

/** What these kinds' debug settings give the shell. */
export interface SkipPlayDebugSettings<RawData> {
  readonly data?: RawData | undefined;
  readonly skipLoadJig: boolean;
  readonly skipPlay: boolean;
}

export function createSkipPlayOpts<RawData>(assetId: AssetId, moduleId: ModuleId, settings: SkipPlayDebugSettings<RawData>): StateOpts<RawData> {
  return { assetId, moduleId, forceRaw: settings.data, skipLoadJig: settings.skipLoadJig, skipPlay: settings.skipPlay };
}
