// The Resource Cover editor's debug fixture: the module of the nil id is made here, not loaded, and nothing is saved.
//
// Owns: entry/module/resource-cover/edit/src/debug.rs. External contract: the URL
// /module/resource-cover/edit/resource/00000000-0000-0000-0000-000000000000/<module id>, which the browser tests open.
// Consumers: ./state.ts, base/sidebar/step-2/state.ts. Cases: state.test.ts.
import type { AssetId } from "../../../../contract/index";
import { assetIdUuid } from "../../../../lib/asset-id";
import { unwrapJi, unwrapOkJi } from "../../../../lib/crash";
import { defaultDesignBaseContent, textFromStr } from "../../../../lib/module-body/design";
import { defaultResourceCoverContent } from "../../../../lib/module-body/resource-cover";
import type { MenuTabKind } from "../../../../ui/tabs/state";
import type { RawData, Step } from "../body";

export interface DebugSettings {
  readonly data: RawData | undefined;
  readonly step: Step | undefined;
  readonly skipSave: boolean;
  readonly skipLoadJig: boolean;
  /** The tab step 2 opens on; the images without it. */
  readonly contentTab: MenuTabKind | undefined;
}

const NIL_UUID = "00000000-0000-0000-0000-000000000000";
const DEBUG_TEXT = "Hello resource cover!";

const NO_DEBUG: DebugSettings = { data: undefined, step: undefined, skipSave: false, skipLoadJig: false, contentTab: undefined };

let current: DebugSettings | undefined;

function fixture(): DebugSettings {
  return {
    data: {
      content: {
        ...defaultResourceCoverContent(),
        base: { ...defaultDesignBaseContent(), theme: "Chalkboard", stickers: [{ Text: textFromStr(DEBUG_TEXT) }] },
      },
    },
    step: "One",
    skipSave: true,
    skipLoadJig: true,
    contentTab: "text",
  };
}

/**
 * Legacy behavior: entry/module/resource-cover/edit/src/debug.rs:101-115 (PB-T070-cards-second-editor-url): called once per
 * page, a second module's URL in the same page is a crash (OnceCell::set).
 */
export function init(assetId: AssetId): void {
  unwrapOkJi(current === undefined ? { ok: true, value: undefined } : { ok: false, error: "debug settings are already set" });
  current = assetIdUuid(assetId) === NIL_UUID ? fixture() : NO_DEBUG;
}

export function settings(): DebugSettings {
  return unwrapJi(current);
}
