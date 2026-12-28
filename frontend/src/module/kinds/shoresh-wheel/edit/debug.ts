// The debug fixture of the editor: the module of the nil id is made here, not loaded, and nothing is saved.
//
// Its URL is /module/shoresh-wheel/edit/jig/00000000-0000-0000-0000-000000000000/<module id>. Consumers: ./state.ts.
import type { AssetId } from "../../../../contract/index";
import { assetIdUuid } from "../../../../lib/asset-id";
import { unwrapJi } from "../../../../lib/crash";
import { shoreshWheelBody, type RawData, type Step } from "../body";

export interface DebugSettings {
  readonly data: RawData | undefined;
  readonly step: Step | undefined;
  readonly skipSave: boolean;
  readonly skipLoadJig: boolean;
}

const NIL_UUID = "00000000-0000-0000-0000-000000000000";

let current: DebugSettings | undefined;

/** Again for the URL of another module in the same page. */
export function init(assetId: AssetId): void {
  current =
    assetIdUuid(assetId) === NIL_UUID
      ? { data: shoreshWheelBody.newWithModeAndTheme("ExploreVerbs", "Blank"), step: "One", skipSave: true, skipLoadJig: true }
      : { data: undefined, step: undefined, skipSave: false, skipLoadJig: false };
}

export function settings(): DebugSettings {
  return unwrapJi(current);
}
