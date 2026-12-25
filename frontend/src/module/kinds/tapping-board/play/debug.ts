// The debug fixture of the Listen & Learn player: a text and two areas, on the nil asset, without any request for a JIG.
//
// Owns: entry/module/tapping-board/play/src/debug.rs. External contract: the URL
// /module/tapping-board/play/jig/00000000-0000-0000-0000-000000000000/<module id>, which the browser tests open.
// Consumers: index.ts. Cases: debug.test.ts.
import type { AssetId, Trace } from "../../../../contract/index";
import { assetIdUuid } from "../../../../lib/asset-id";
import { unwrapJi, unwrapOkJi } from "../../../../lib/crash";
import { setTranslation2d } from "../../../../lib/math/transform";
import { defaultModuleAssist, identityTransform } from "../../../../lib/module-body/body";
import { defaultDesignBaseContent, textFromStr } from "../../../../lib/module-body/design";
import { TAPPING_BOARD_STEPS } from "../../../../lib/module-body/tapping-board";
import type { RawData } from "../body";

export interface DebugSettings {
  readonly data?: RawData;
  readonly skipLoadJig: boolean;
}

const NIL_UUID = "00000000-0000-0000-0000-000000000000";
const AUDIO_UUID = "734314da-0b07-11ec-95f0-2b4855fa3cb8";
const DEBUG_TEXT = "Text from rust";
const DEBUG_INSTRUCTIONS = "Heya World!";

const DEFAULT_SETTINGS: DebugSettings = { skipLoadJig: false };

/** InitTrace::Ellipse. */
function ellipse(x: number, y: number, radiusX: number, radiusY: number): Trace {
  return {
    shape: { Ellipse: [radiusX, radiusY] },
    transform: setTranslation2d(identityTransform(), x, y),
    kind: "Regular",
    audio: { id: AUDIO_UUID, lib: "User" },
    text: "hello world!",
  };
}

function fixture(): RawData {
  return {
    content: {
      mode: "Words",
      editor_state: { step: TAPPING_BOARD_STEPS.default, steps_completed: [] },
      play_settings: { hint: "None", next: "SelectAll" },
      traces: [ellipse(0.3, 0.4, 0.2, 0.1), ellipse(0.1, 0.1, 0.1, 0.1)],
      base: {
        ...defaultDesignBaseContent("Chalkboard"),
        instructions: { ...defaultModuleAssist(), text: DEBUG_INSTRUCTIONS },
        stickers: [{ Text: textFromStr(DEBUG_TEXT) }],
      },
    },
  };
}

let current: DebugSettings | undefined;

/**
 * The nil id of any asset type gets the fixture.
 * Legacy behavior: entry/module/tapping-board/play/src/debug.rs:127-146 (PB-T105-debug-second-url): called once per page; a
 * second player URL in the same page, also one with only another hash, is a crash (OnceCell::set). The running player stays.
 */
export function init(assetId: AssetId): void {
  unwrapOkJi(current === undefined ? { ok: true, value: undefined } : { ok: false, error: "debug settings are already set" });
  current = assetIdUuid(assetId) === NIL_UUID ? { data: fixture(), skipLoadJig: true } : DEFAULT_SETTINGS;
}

export function settings(): DebugSettings {
  return unwrapJi(current);
}
