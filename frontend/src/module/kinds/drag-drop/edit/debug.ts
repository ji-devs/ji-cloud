// The Drag & Drop editor's debug fixture: the module of the nil id is made here, not loaded, and nothing is saved.
//
// Owns: entry/module/drag-drop/edit/src/debug.rs. External contract: the URL
// /module/drag-drop/edit/jig/00000000-0000-0000-0000-000000000000/<module id>, which the browser tests open.
// Consumers: ./state.ts, base/state.ts, base/actions.ts, base/sidebar/step-4/state.ts.
// Cases: state.test.ts.
import type { AssetId, GroupsDesignSticker, Item, TraceKind } from "../../../../contract/index";
import { assetIdUuid } from "../../../../lib/asset-id";
import { unwrapJi, unwrapOkJi } from "../../../../lib/crash";
import { rotateZ, setScale2d, setTranslation2d } from "../../../../lib/math/transform";
import { identityTransform } from "../../../../lib/module-body/body";
import { textFromStr } from "../../../../lib/module-body/design";
import { defaultDragDropContent, defaultInteractive } from "../../../../lib/module-body/drag-drop";
import type { MenuTabKind } from "../../../../ui/tabs/state";
import type { RawData, Step } from "../body";

export interface DebugSettings {
  readonly data: RawData | undefined;
  readonly step: Step | undefined;
  readonly skipSave: boolean;
  readonly skipLoadJig: boolean;
  /** The kind of the areas that are drawn; Regular without it. */
  readonly drawKind: TraceKind | undefined;
  readonly step4Tab: MenuTabKind | undefined;
}

const NIL_UUID = "00000000-0000-0000-0000-000000000000";
const IMAGE_UUID = "f2e63cf2-ee11-11eb-9b68-4bf1f063ab1c";
const DEBUG_TEXT = "Debug Text";
const ANGLE = 1.5;

const NO_DEBUG: DebugSettings = { data: undefined, step: undefined, skipSave: false, skipLoadJig: false, drawKind: undefined, step4Tab: undefined };

let current: DebugSettings | undefined;

function text(x: number, y: number): GroupsDesignSticker {
  const raw = textFromStr(DEBUG_TEXT);
  return { Text: { ...raw, transform: rotateZ(setTranslation2d(raw.transform, x, y), ANGLE) } };
}

function sprite(x: number, y: number): GroupsDesignSticker {
  return {
    Sprite: {
      image: { id: IMAGE_UUID, lib: "Global", kind: "png" },
      transform: rotateZ(setTranslation2d(setScale2d(identityTransform(), 0.3, 0.3), x, y), ANGLE),
      effects: [],
      flip_horizontal: false,
      flip_vertical: false,
      hover_animation: null,
      hidden: null,
    },
  };
}

function interactive(sticker: GroupsDesignSticker): Item {
  return { sticker, kind: { Interactive: defaultInteractive() } };
}

function fixture(): DebugSettings {
  return {
    data: {
      content: {
        ...defaultDragDropContent("SettingTable", "Chalkboard"),
        items: [{ sticker: text(0.3, 0.3), kind: "Static" }, interactive(text(-0.3, -0.3)), interactive(sprite(-0.3, 0.1))],
        target_areas: [
          { trace: { shape: { Ellipse: [0.2, 0.1] }, transform: setTranslation2d(identityTransform(), 0.3, 0.4), kind: "Regular", audio: null, text: null } },
        ],
      },
    },
    step: "Three",
    skipSave: true,
    skipLoadJig: true,
    drawKind: undefined,
    step4Tab: "play-settings",
  };
}

/**
 * Legacy behavior: entry/module/drag-drop/edit/src/debug.rs:162-193 (PB-T070-cards-second-editor-url): called once per page,
 * a second module's URL in the same page is a crash (OnceCell::set).
 */
export function init(assetId: AssetId): void {
  unwrapOkJi(current === undefined ? { ok: true, value: undefined } : { ok: false, error: "debug settings are already set" });
  current = assetIdUuid(assetId) === NIL_UUID ? fixture() : NO_DEBUG;
}

export function settings(): DebugSettings {
  return unwrapJi(current);
}
