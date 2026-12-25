// The debug fixture of the Drag & Drop player: a text, a picture to drag and three places, on the nil asset, without any
// request for a JIG and without the play button.
//
// Owns: entry/module/drag-drop/play/src/debug.rs, except DEBUGGING_EVALUATION_RESULT (a red canvas over the trace that was
// hit, in a local build), which is in base/game/playing/actions.ts (PB-Q-drag-drop-24). External contract: the URL
// /module/drag-drop/play/jig/00000000-0000-0000-0000-000000000000/<module id>, which the browser tests open.
// Consumers: index.ts. Cases: debug.test.ts.
import type { AssetId, Audio, Trace, TraceShape, Transform } from "../../../../contract/index";
import { assetIdUuid } from "../../../../lib/asset-id";
import { unwrapJi, unwrapOkJi } from "../../../../lib/crash";
import { rotateZ, setScale2d, setTranslation2d } from "../../../../lib/math/transform";
import { defaultModuleAssist, identityTransform } from "../../../../lib/module-body/body";
import { defaultBackgrounds, textFromStr } from "../../../../lib/module-body/design";
import { defaultDragDropContent, defaultDragDropPlaySettings } from "../../../../lib/module-body/drag-drop";
import type { RawData } from "../body";

export interface DebugSettings {
  readonly data?: RawData;
  readonly skipLoadJig: boolean;
  readonly skipPlay: boolean;
}

const NIL_UUID = "00000000-0000-0000-0000-000000000000";
const IMAGE_UUID = "f2e63cf2-ee11-11eb-9b68-4bf1f063ab1c";
const AUDIO: Audio = { id: "734314da-0b07-11ec-95f0-2b4855fa3cb8", lib: "User" };
const DEBUG_TEXT = "Hello World this is a long line of text";

const DEFAULT_SETTINGS: DebugSettings = { skipLoadJig: false, skipPlay: false };

/** Turned by 1.5 radians and stretched, as `transform_more` and the picture have it. */
function turnedAndStretched(t: Transform): Transform {
  return setScale2d(rotateZ(t, 1.5), 0.2, 1.3);
}

function placedAt(x: number, y: number): Transform {
  return setTranslation2d(identityTransform(), x, y);
}

function trace(x: number, y: number, shape: TraceShape): Trace {
  return { shape, transform: turnedAndStretched(placedAt(x, y)), kind: "Regular", audio: null, text: null };
}

function fixture(): RawData {
  const text = textFromStr(DEBUG_TEXT);
  return {
    content: {
      ...defaultDragDropContent("SettingTable", "Chalkboard"),
      target_areas: [
        { trace: trace(0.6, 0.1, { Rect: [0.1, 0.2] }) },
        { trace: trace(0.3, 0.4, { Ellipse: [0.2, 0.1] }) },
        { trace: trace(0.6, 0.1, { Path: [[0.1, 0.2], [0.1, 0.4], [0.3, 0.5], [0.3, 0.6]] }) },
      ],
      items: [
        { sticker: { Text: { ...text, transform: rotateZ(placedAt(0.3, 0.3), 1) } }, kind: "Static" },
        {
          sticker: {
            Sprite: {
              image: { id: IMAGE_UUID, lib: "Global", kind: "png" },
              transform: turnedAndStretched(placedAt(-0.3, 0.3)),
              effects: [],
              flip_horizontal: false,
              flip_vertical: false,
              hover_animation: null,
              hidden: null,
            },
          },
          kind: { Interactive: { audio: AUDIO, target_transform: identityTransform() } },
        },
      ],
      instructions: defaultModuleAssist(),
      feedback: { text: "good job!", audio: AUDIO },
      backgrounds: defaultBackgrounds(),
      // Legacy behavior: entry/module/drag-drop/play/src/debug.rs:214 (PB-Q-drag-drop-31): no player around this route
      // moves the play on, so the highlight never comes and nothing can be dragged.
      play_settings: { ...defaultDragDropPlaySettings(), hint: "Highlight" },
    },
  };
}

let current: DebugSettings | undefined;

/**
 * The nil id of any asset type gets the fixture.
 * Legacy behavior: entry/module/drag-drop/play/src/debug.rs:214-267 (PB-T105-debug-second-url): called once per page; a
 * second player URL in the same page, also one with only another hash, is a crash (OnceCell::set). The running game stays.
 */
export function init(assetId: AssetId): void {
  unwrapOkJi(current === undefined ? { ok: true, value: undefined } : { ok: false, error: "debug settings are already set" });
  current = assetIdUuid(assetId) === NIL_UUID ? { data: fixture(), skipLoadJig: true, skipPlay: true } : DEFAULT_SETTINGS;
}

export function settings(): DebugSettings {
  return unwrapJi(current);
}
