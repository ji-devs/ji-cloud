// The Listen & Learn editor's debug fixture: the module of the nil id is made here, not loaded, and nothing is saved.
//
// Owns: entry/module/tapping-board/edit/src/debug.rs, without bg_tab, which no code reads. External contract: the URL
// /module/tapping-board/edit/jig/00000000-0000-0000-0000-000000000000/<module id>, which the browser tests open.
// Consumers: ./state.ts, base/state.ts, base/sidebar. Cases: state.test.ts.
import type { AssetId, TraceKind } from "../../../../contract/index";
import { assetIdUuid } from "../../../../lib/asset-id";
import { unwrapJi, unwrapOkJi } from "../../../../lib/crash";
import { setTranslation2d } from "../../../../lib/math/transform";
import { identityTransform } from "../../../../lib/module-body/body";
import { defaultDesignBaseContent, textFromStr } from "../../../../lib/module-body/design";
import { defaultTappingBoardPlaySettings, TAPPING_BOARD_STEPS } from "../../../../lib/module-body/tapping-board";
import type { MenuTabKind } from "../../../../ui/tabs/state";
import type { RawData, Step } from "../body";

export interface DebugSettings {
  readonly data: RawData | undefined;
  readonly step: Step | undefined;
  readonly skipSave: boolean;
  readonly skipLoadJig: boolean;
  /** The tab that the content step opens on; Text without it. */
  readonly contentTab: MenuTabKind | undefined;
  /** The tab that opens when an area is selected; Audio without it. */
  readonly interactionTab: MenuTabKind | undefined;
  /** The tab that the settings step opens on; the play settings without it. */
  readonly settingsTab: MenuTabKind | undefined;
  /** The kind of the areas that are drawn; Regular without it. */
  readonly drawKind: TraceKind | undefined;
}

const NIL_UUID = "00000000-0000-0000-0000-000000000000";
const AUDIO_UUID = "734314da-0b07-11ec-95f0-2b4855fa3cb8";
const DEBUG_TEXT = "Text from rust";

const NO_DEBUG: DebugSettings = {
  data: undefined,
  step: undefined,
  skipSave: false,
  skipLoadJig: false,
  contentTab: undefined,
  interactionTab: undefined,
  settingsTab: undefined,
  drawKind: undefined,
};

function fixture(): DebugSettings {
  return {
    data: {
      content: {
        mode: "Words",
        editor_state: { step: TAPPING_BOARD_STEPS.default, steps_completed: [] },
        traces: [
          {
            shape: { Ellipse: [0.2, 0.1] },
            transform: setTranslation2d(identityTransform(), 0.3, 0.4),
            kind: "Regular",
            audio: { id: AUDIO_UUID, lib: "User" },
            text: "hello world",
          },
        ],
        base: { ...defaultDesignBaseContent("Chalkboard"), stickers: [{ Text: textFromStr(DEBUG_TEXT) }] },
        play_settings: defaultTappingBoardPlaySettings(),
      },
    },
    step: "Three",
    skipSave: true,
    skipLoadJig: true,
    contentTab: "text",
    interactionTab: "audio",
    settingsTab: "play-settings",
    drawKind: undefined,
  };
}

let current: DebugSettings | undefined;

/**
 * Legacy behavior: entry/module/tapping-board/edit/src/debug.rs:132-146 (PB-T070-cards-second-editor-url): called once per
 * page, a second module's URL in the same page is a crash (OnceCell::set).
 */
export function init(assetId: AssetId): void {
  unwrapOkJi(current === undefined ? { ok: true, value: undefined } : { ok: false, error: "debug settings are already set" });
  current = assetIdUuid(assetId) === NIL_UUID ? fixture() : NO_DEBUG;
}

export function settings(): DebugSettings {
  return unwrapJi(current);
}
