// The debug fixture of the Resource Cover player: a text on the nil asset, without any request for an asset.
//
// Owns: entry/module/resource-cover/play/src/debug.rs. External contract: the URL
// /module/resource-cover/play/resource/00000000-0000-0000-0000-000000000000/<module id>, which the browser tests open.
// Consumers: index.ts. Cases: debug.test.ts, index.test.tsx.
import type { AssetId } from "../../../../contract/index";
import { assetIdUuid } from "../../../../lib/asset-id";
import { unwrapJi, unwrapOkJi } from "../../../../lib/crash";
import { defaultDesignBaseContent, textFromStr } from "../../../../lib/module-body/design";
import { defaultResourceCoverContent } from "../../../../lib/module-body/resource-cover";
import type { RawData } from "../body";

export interface DebugSettings {
  readonly data?: RawData;
  readonly skipLoadJig: boolean;
}

const NIL_UUID = "00000000-0000-0000-0000-000000000000";
const DEBUG_TEXT = "Hello World!";

const DEFAULT_SETTINGS: DebugSettings = { skipLoadJig: false };

function fixture(): RawData {
  return {
    content: {
      ...defaultResourceCoverContent(),
      base: {
        ...defaultDesignBaseContent(),
        theme: "Chalkboard",
        instructions: { text: "Heya World!", audio: null },
        stickers: [{ Text: textFromStr(DEBUG_TEXT) }],
      },
    },
  };
}

let current: DebugSettings | undefined;

/**
 * The nil id of any asset type gets the fixture.
 * Legacy behavior: entry/module/resource-cover/play/src/debug.rs:90-103 (PB-T105-debug-second-url): called once per page; a
 * second player URL in the same page is a crash (OnceCell::set).
 */
export function init(assetId: AssetId): void {
  unwrapOkJi(current === undefined ? { ok: true, value: undefined } : { ok: false, error: "debug settings are already set" });
  current = assetIdUuid(assetId) === NIL_UUID ? { data: fixture(), skipLoadJig: true } : DEFAULT_SETTINGS;
}

export function settings(): DebugSettings {
  return unwrapJi(current);
}
