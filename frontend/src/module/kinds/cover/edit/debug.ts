// The Cover editor's debug fixture: the module of the nil id is made here, not loaded, and nothing is saved.
//
// Owns: entry/module/cover/edit/src/debug.rs, without bg_tab, which no code reads. External contract: the URL
// /module/cover/edit/jig/00000000-0000-0000-0000-000000000000/<module id>, which the browser tests open.
// Consumers: ./state.ts, base/sidebar/step-2/state.ts. Cases: state.test.ts.
import type { AssetId } from "../../../../contract/index";
import { assetIdUuid } from "../../../../lib/asset-id";
import { unwrapJi, unwrapOkJi } from "../../../../lib/crash";
import { defaultCoverPlaySettings, COVER_STEPS } from "../../../../lib/module-body/cover";
import { defaultDesignBaseContent, textFromStr } from "../../../../lib/module-body/design";
import type { MenuTabKind } from "../../../../ui/tabs/state";
import type { RawData, Step } from "../body";

export interface DebugSettings {
  readonly data: RawData | undefined;
  readonly step: Step | undefined;
  readonly skipSave: boolean;
  readonly skipLoadJig: boolean;
  /** The tab that the content step opens on; Text without it. */
  readonly contentTab: MenuTabKind | undefined;
}

const NIL_UUID = "00000000-0000-0000-0000-000000000000";
const DEBUG_TEXT = "Hello World!";

const NO_DEBUG: DebugSettings = { data: undefined, step: undefined, skipSave: false, skipLoadJig: false, contentTab: undefined };

function fixture(): DebugSettings {
  return {
    data: {
      content: {
        editor_state: { step: COVER_STEPS.default, steps_completed: [] },
        base: { ...defaultDesignBaseContent("Chalkboard"), stickers: [{ Text: textFromStr(DEBUG_TEXT) }] },
        audio: null,
        play_settings: defaultCoverPlaySettings(),
      },
    },
    step: "One",
    skipSave: true,
    skipLoadJig: true,
    contentTab: "text",
  };
}

let current: DebugSettings | undefined;

/**
 * Legacy behavior: entry/module/cover/edit/src/debug.rs:101-115 (PB-T070-cards-second-editor-url): called once per page, a
 * second module's URL in the same page is a crash (OnceCell::set).
 */
export function init(assetId: AssetId): void {
  unwrapOkJi(current === undefined ? { ok: true, value: undefined } : { ok: false, error: "debug settings are already set" });
  current = assetIdUuid(assetId) === NIL_UUID ? fixture() : NO_DEBUG;
}

export function settings(): DebugSettings {
  return unwrapJi(current);
}
