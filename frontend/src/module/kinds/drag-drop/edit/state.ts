// The Drag & Drop editor as the edit shell takes it.
//
// Owns: entry/module/drag-drop/edit/src/state.rs (create_state) and the kind's strategy object.
// Consumers: entries/module/drag-drop/edit. Cases: state.test.ts.
import type { AssetId, ModuleId } from "../../../../contract/index";
import { createState as createDesignState } from "../../../groups/design/edit/kind/state";
import type { GenericState } from "../../../shell/edit/entry/state";
import type { ModuleEditStrategy } from "../../../shell/edit/entry/strategy";
import { startEditor } from "../../../shell/edit/kind/start";
import { dragDropBody, type Mode, type RawData, type Step } from "../body";
import { initFromRaw } from "./base/init";
import type { Base } from "./base/state";
import * as debug from "./debug";

export const dragDropEditStrategy: ModuleEditStrategy<RawData, Mode, Step, Base> = {
  body: dragDropBody,
  // shared/rust/src/domain/module/body/drag_drop.rs:125
  rawFields: { leftOut: { item_targets: "empty list" } },
  initFromRaw,
};

export function createState(assetId: AssetId, moduleId: ModuleId): GenericState<RawData, Mode, Step, Base> {
  return createDesignState(dragDropEditStrategy, debug, assetId, moduleId);
}

/** The bundle's start (lib.rs main_js). */
export function startDragDropEdit(): Promise<void> {
  return startEditor({ kind: "DragDrop", createState });
}
