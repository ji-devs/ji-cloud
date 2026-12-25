// The tracing editor's debug fixture: the module of the nil id is made here, not loaded, and nothing is saved.
//
// Owns: entry/module/tracing/edit/src/debug.rs. External contract: the URL
// /module/tracing/edit/jig/00000000-0000-0000-0000-000000000000/<module id>, which the browser tests open, with ?step=2|3|4.
// Consumers: ./state.ts. Cases: state.test.ts.
import type { AssetId } from "../../../../contract/index";
import { assetIdUuid } from "../../../../lib/asset-id";
import { unwrapJi, unwrapOkJi } from "../../../../lib/crash";
import { defaultDesignBaseContent } from "../../../../lib/module-body/design";
import { defaultTracingPlaySettings, TRACING_STEPS } from "../../../../lib/module-body/tracing";
import { getParam } from "../../../../lib/routes";
import type { RawData, Step } from "../body";
import { sampleItems } from "../sample-items";

export interface DebugSettings {
  readonly data: RawData | undefined;
  readonly step: Step | undefined;
  readonly skipSave: boolean;
  readonly skipLoadJig: boolean;
}

const NIL_UUID = "00000000-0000-0000-0000-000000000000";
const NO_DEBUG: DebugSettings = { data: undefined, step: undefined, skipSave: false, skipLoadJig: false };

function stepOfUrl(): Step {
  switch (getParam("step")) {
    case "2":
      return "Two";
    case "3":
      return "Three";
    case "4":
      return "Four";
    default:
      return "One";
  }
}

function fixture(): DebugSettings {
  return {
    data: {
      content: {
        base: { ...defaultDesignBaseContent("Chalkboard"), stickers: [] },
        editor_state: { step: TRACING_STEPS.default, steps_completed: [] },
        source: { BuiltIn: { set: "English", case: "Upper" } },
        selection: "Pick",
        items: sampleItems(),
        play_settings: defaultTracingPlaySettings(),
      },
    },
    step: stepOfUrl(),
    skipSave: true,
    skipLoadJig: true,
  };
}

let current: DebugSettings | undefined;

/**
 * The nil id of any kind of asset gets the fixture.
 * Legacy behavior: entry/module/tracing/edit/src/debug.rs:68-74 (PB-T070-cards-second-editor-url): called once per page, a second
 * module's URL in the same page is a crash (OnceCell::set).
 */
export function init(assetId: AssetId): void {
  unwrapOkJi(current === undefined ? { ok: true, value: undefined } : { ok: false, error: "debug settings are already set" });
  current = assetIdUuid(assetId) === NIL_UUID ? fixture() : NO_DEBUG;
}

export function settings(): DebugSettings {
  return unwrapJi(current);
}
