// The Find the Answer editor's debug fixture: the module of the nil JIG is made here, not loaded, and nothing is saved.
//
// Owns: entry/module/find-answer/edit/src/debug.rs, without bg_tab and interaction_tab, which no code reads. External
// contract: the URL /module/find-answer/edit/jig/00000000-0000-0000-0000-000000000000/<module id>, which the browser tests open.
// Consumers: ./state.ts, base/state.ts, base/sidebar. Cases: state.test.ts.
import type { AssetId, TraceKind } from "../../../../contract/index";
import { assetIdUuid } from "../../../../lib/asset-id";
import { unwrapJi } from "../../../../lib/crash";
import { defaultDesignBaseContent, textFromStr } from "../../../../lib/module-body/design";
import { defaultFindAnswerPlaySettings, FIND_ANSWER_STEPS } from "../../../../lib/module-body/find-answer";
import type { MenuTabKind } from "../../../../ui/tabs/state";
import type { RawData, Step } from "../body";

export interface DebugSettings {
  readonly data: RawData | undefined;
  readonly step: Step | undefined;
  readonly skipSave: boolean;
  readonly skipLoadJig: boolean;
  /** The tab that the content step opens on; Text without it. */
  readonly contentTab: MenuTabKind | undefined;
  /** The tab that the settings step opens on; the play settings without it. */
  readonly settingsTab: MenuTabKind | undefined;
  /** The kind of the areas that are drawn, in place of the one the open tab asks for. */
  readonly drawKind: TraceKind | undefined;
}

const NIL_UUID = "00000000-0000-0000-0000-000000000000";
const DEBUG_TEXT = "Text from rust";

const NO_DEBUG: DebugSettings = {
  data: undefined,
  step: undefined,
  skipSave: false,
  skipLoadJig: false,
  contentTab: undefined,
  settingsTab: undefined,
  drawKind: undefined,
};

function fixture(): DebugSettings {
  return {
    data: {
      content: {
        mode: "Family",
        editor_state: { step: FIND_ANSWER_STEPS.default, steps_completed: [] },
        base: { ...defaultDesignBaseContent("Chalkboard"), stickers: [{ Text: textFromStr(DEBUG_TEXT) }] },
        questions: [],
        question_field: { Dynamic: null },
        play_settings: defaultFindAnswerPlaySettings(),
      },
    },
    step: "Three",
    skipSave: true,
    skipLoadJig: true,
    contentTab: "text",
    settingsTab: "play-settings",
    drawKind: undefined,
  };
}

let current: DebugSettings | undefined;

/**
 * Only the nil JIG gets the fixture, not the nil id of another asset type.
 * Again for the URL of another module in the same page.
 */
export function init(assetId: AssetId): void {
  current = "jigId" in assetId && assetIdUuid(assetId) === NIL_UUID ? fixture() : NO_DEBUG;
}

export function settings(): DebugSettings {
  return unwrapJi(current);
}
