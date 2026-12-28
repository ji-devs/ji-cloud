// The Embed editor's debug fixture: the module of the nil id is made here, not loaded, and nothing is saved.
//
// Owns: entry/module/embed/edit/src/debug.rs. Its bg_tab is left out: no code reads it. External contract: the URL
// /module/embed/edit/jig/00000000-0000-0000-0000-000000000000/<module id>, which the browser tests open.
// Consumers: ./state.ts, base/sidebar/step-2/state.ts. Cases: state.test.ts.
import type { AssetId } from "../../../../contract/index";
import { assetIdUuid } from "../../../../lib/asset-id";
import { unwrapJi } from "../../../../lib/crash";
import { defaultDesignBaseContent } from "../../../../lib/module-body/design";
import { EMBED_MODES } from "../../../../lib/module-body/embed";
import type { MenuTabKind } from "../../../../ui/tabs/state";
import type { RawData, Step } from "../body";

export interface DebugSettings {
  readonly data: RawData | undefined;
  readonly step: Step | undefined;
  readonly skipSave: boolean;
  readonly skipLoadJig: boolean;
  /** The tab that the second step opens on. */
  readonly contentTab: MenuTabKind | undefined;
}

const NIL_UUID = "00000000-0000-0000-0000-000000000000";

const NO_DEBUG: DebugSettings = { data: undefined, step: undefined, skipSave: false, skipLoadJig: false, contentTab: undefined };

function fixture(): DebugSettings {
  return {
    data: {
      content: {
        editor_state: { step: "One", steps_completed: [] },
        mode: EMBED_MODES.default,
        base: { ...defaultDesignBaseContent("Chalkboard"), stickers: [] },
      },
    },
    step: "One",
    skipSave: true,
    skipLoadJig: true,
    contentTab: "embed",
  };
}

let current: DebugSettings | undefined;

/** Again for the URL of another module in the same page. */
export function init(assetId: AssetId): void {
  current = assetIdUuid(assetId) === NIL_UUID ? fixture() : NO_DEBUG;
}

export function settings(): DebugSettings {
  return unwrapJi(current);
}
