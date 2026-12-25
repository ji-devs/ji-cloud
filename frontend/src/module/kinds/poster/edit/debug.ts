// The Talking Poster editor's debug fixture: the module of the nil id is made here, not loaded, and nothing is saved.
//
// Owns: entry/module/poster/edit/src/debug.rs. The fixture's background tab is read by nothing, and its variant with a
// picture is chosen by nothing, so they are not here. External contract: the URL
// /module/poster/edit/jig/00000000-0000-0000-0000-000000000000/<module id>, which the browser tests open.
// Consumers: ./state.ts, base/sidebar/step-2/state.ts. Cases: state.test.ts.
import type { AssetId } from "../../../../contract/index";
import { assetIdUuid } from "../../../../lib/asset-id";
import { unwrapJi, unwrapOkJi } from "../../../../lib/crash";
import { defaultModuleAssist } from "../../../../lib/module-body/body";
import { defaultBackgrounds, textFromStr } from "../../../../lib/module-body/design";
import { defaultPosterPlaySettings, POSTER_STEPS } from "../../../../lib/module-body/poster";
import type { MenuTabKind } from "../../../../ui/tabs/state";
import type { RawData, Step } from "../body";

export interface DebugSettings {
  readonly data: RawData | undefined;
  readonly step: Step | undefined;
  readonly skipSave: boolean;
  readonly skipLoadJig: boolean;
  /** The tab the content step opens on; the texts without it. */
  readonly contentTab: MenuTabKind | undefined;
}

const NIL_UUID = "00000000-0000-0000-0000-000000000000";
const DEBUG_TEXT = "Hello World!";

const NO_DEBUG: DebugSettings = { data: undefined, step: undefined, skipSave: false, skipLoadJig: false, contentTab: undefined };

let current: DebugSettings | undefined;

function fixture(): DebugSettings {
  return {
    data: {
      content: {
        editor_state: { step: POSTER_STEPS.default, steps_completed: [] },
        mode: "Poster",
        audio: null,
        base: {
          theme: "Chalkboard",
          instructions: defaultModuleAssist(),
          feedback: defaultModuleAssist(),
          stickers: [{ Text: textFromStr(DEBUG_TEXT) }],
          backgrounds: defaultBackgrounds(),
        },
        play_settings: defaultPosterPlaySettings(),
      },
    },
    step: "One",
    skipSave: true,
    skipLoadJig: true,
    contentTab: "text",
  };
}

/**
 * Legacy behavior: entry/module/poster/edit/src/debug.rs:106-120 (PB-T070-cards-second-editor-url): called once per page, a
 * second module's URL in the same page is a crash (OnceCell::set).
 */
export function init(assetId: AssetId): void {
  unwrapOkJi(current === undefined ? { ok: true, value: undefined } : { ok: false, error: "debug settings are already set" });
  current = assetIdUuid(assetId) === NIL_UUID ? fixture() : NO_DEBUG;
}

export function settings(): DebugSettings {
  return unwrapJi(current);
}
