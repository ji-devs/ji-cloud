// The debug fixture of the Talking Poster player: one text and instructions on the nil asset, without any request for a JIG.
//
// Owns: entry/module/poster/play/src/debug.rs. Its variant with a picture is chosen by nothing, so it is not here.
// External contract: the URL /module/poster/play/jig/00000000-0000-0000-0000-000000000000/<module id>, which the browser
// tests open.
// Consumers: index.ts. Cases: debug.test.ts.
import type { AssetId } from "../../../../contract/index";
import { assetIdUuid } from "../../../../lib/asset-id";
import { unwrapJi, unwrapOkJi } from "../../../../lib/crash";
import { defaultModuleAssist } from "../../../../lib/module-body/body";
import { defaultBackgrounds, textFromStr } from "../../../../lib/module-body/design";
import { defaultPosterPlaySettings, POSTER_STEPS } from "../../../../lib/module-body/poster";
import type { RawData } from "../body";

export interface DebugSettings {
  readonly data?: RawData;
  readonly skipLoadJig: boolean;
}

const NIL_UUID = "00000000-0000-0000-0000-000000000000";
const DEBUG_TEXT = "Hello World!";
const DEBUG_INSTRUCTIONS = "Heya World!";

const DEFAULT_SETTINGS: DebugSettings = { skipLoadJig: false };

function fixture(): RawData {
  return {
    content: {
      editor_state: { step: POSTER_STEPS.default, steps_completed: [] },
      mode: "Poster",
      audio: null,
      base: {
        theme: "Chalkboard",
        instructions: { ...defaultModuleAssist(), text: DEBUG_INSTRUCTIONS },
        feedback: defaultModuleAssist(),
        stickers: [{ Text: textFromStr(DEBUG_TEXT) }],
        backgrounds: defaultBackgrounds(),
      },
      play_settings: defaultPosterPlaySettings(),
    },
  };
}

let current: DebugSettings | undefined;

/**
 * The nil id of any asset type gets the fixture.
 * Legacy behavior: entry/module/poster/play/src/debug.rs:96-109 (PB-T105-debug-second-url): called once per page; a second
 * player URL in the same page, also one with only another hash, is a crash (OnceCell::set). The running poster stays.
 */
export function init(assetId: AssetId): void {
  unwrapOkJi(current === undefined ? { ok: true, value: undefined } : { ok: false, error: "debug settings are already set" });
  current = assetIdUuid(assetId) === NIL_UUID ? { data: fixture(), skipLoadJig: true } : DEFAULT_SETTINGS;
}

export function settings(): DebugSettings {
  return unwrapJi(current);
}
