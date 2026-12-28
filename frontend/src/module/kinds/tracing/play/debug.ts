// The debug fixture of the tracing player: the sample items, on the nil JIG, without any request for a JIG.
//
// Owns: entry/module/tracing/play/src/debug.rs. External contract: the URL
// /module/tracing/play/jig/00000000-0000-0000-0000-000000000000/<module id>, which the browser tests open, with ?items=N
// (only the first N items) and ?attempts=N (the tries of an item).
// Consumers: index.ts. Cases: debug.test.ts.
import type { AssetId } from "../../../../contract/index";
import { unwrapJi, unwrapOkJi } from "../../../../lib/crash";
import { defaultDesignBaseContent } from "../../../../lib/module-body/design";
import { defaultTracingPlaySettings, TRACING_STEPS } from "../../../../lib/module-body/tracing";
import { getParamIndex } from "../../../../lib/routes";
import type { RawData } from "../body";
import { sampleItems } from "../sample-items";

export interface DebugSettings {
  readonly data?: RawData;
  readonly skipLoadJig: boolean;
}

const NIL_UUID = "00000000-0000-0000-0000-000000000000";
const MAX_U8 = 255;
const DEFAULT_SETTINGS: DebugSettings = { skipLoadJig: false };

function fixture(): RawData {
  const items = getParamIndex("items");
  const attempts = getParamIndex("attempts");
  const settings = defaultTracingPlaySettings();
  return {
    content: {
      base: { ...defaultDesignBaseContent("Chalkboard"), stickers: [] },
      editor_state: { step: TRACING_STEPS.default, steps_completed: [] },
      source: { BuiltIn: { set: "English", case: "Upper" } },
      selection: "One",
      items: items === null ? sampleItems() : sampleItems().slice(0, Math.max(items, 1)),
      play_settings: attempts === null || attempts > MAX_U8 ? settings : { ...settings, attempts: { Limited: Math.max(attempts, 1) } },
    },
  };
}

let current: DebugSettings | undefined;

/**
 * Only the nil id of a JIG gets the fixture, not that of a resource or another asset.
 * Legacy behavior: entry/module/tracing/play/src/debug.rs:66-72 (PB-T105-debug-second-url): called once per page; a second
 * player URL in the same page is a crash (OnceCell::set). The running player stays.
 */
export function init(assetId: AssetId): void {
  unwrapOkJi(current === undefined ? { ok: true, value: undefined } : { ok: false, error: "debug settings are already set" });
  current = "jigId" in assetId && assetId.jigId === NIL_UUID ? { data: fixture(), skipLoadJig: true } : DEFAULT_SETTINGS;
}

export function settings(): DebugSettings {
  return unwrapJi(current);
}
