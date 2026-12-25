// A Drag & Drop game for the tests of the player.
//
// Owns: test helpers only. Consumers: the tests of module/kinds/drag-drop/play/base. Cases: none of its own.
import type { DragDropContent, DragDropItemKind, Item, TargetTransform, Trace, Transform } from "../../../../../contract/index";
import { setTranslation2d } from "../../../../../lib/math/transform";
import { identityTransform } from "../../../../../lib/module-body/body";
import { textFromStr } from "../../../../../lib/module-body/design";
import { defaultDragDropContent } from "../../../../../lib/module-body/drag-drop";
import { createMutable } from "../../../../../lib/mutable";
import type { ModulePlayPhase } from "../../../../shell/play/entry/state";
import { createBase, type Base } from "./state";

export const JIG = "00000000-0000-4000-8000-0000000000a0";
export const AUDIO = { id: "00000000-0000-4000-8000-0000000000a1", lib: "User" } as const;

export const placedAt = (x: number, y: number): Transform => setTranslation2d(identityTransform(), x, y);

export function item(text: string, kind: DragDropItemKind | "Interactive", x = 0, y = 0): Item {
  return {
    sticker: { Text: { ...textFromStr(text), transform: placedAt(x, y) } },
    kind: kind === "Interactive" ? { Interactive: { audio: null, target_transform: null } } : kind,
  };
}

export const TRACE: Trace = { shape: { Rect: [0.1, 0.1] }, transform: identityTransform(), kind: "Regular", audio: null, text: null };

export const target = (sticker_idx: number, trace_idx: number, x = 0.4, y = 0.3): TargetTransform => ({ sticker_idx, trace_idx, transform: placedAt(x, y) });

/** Three areas, and what `content` changes. */
export function game(content: Partial<DragDropContent> = {}): Base {
  return createBase({
    assetId: { jigId: JIG },
    moduleId: JIG,
    stableModuleId: JIG,
    asset: { jig: { id: JIG } } as never,
    raw: { content: { ...defaultDragDropContent("Sorting", "Chalkboard"), target_areas: [{ trace: TRACE }, { trace: TRACE }, { trace: TRACE }], ...content } },
    source: "Load",
    themeId: "Chalkboard",
    playPhase: createMutable<ModulePlayPhase>("Playing"),
  });
}
