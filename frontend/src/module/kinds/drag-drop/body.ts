// The Drag & Drop module's body functions as the editor shell and the player take them.
//
// Owns: the names the kind uses for its body types, and its BodyExt, built from lib/module-body/drag-drop
// (shared/rust/src/domain/module/body/drag_drop.rs).
// Consumers: module/kinds/drag-drop/edit, module/kinds/drag-drop/play.
// Cases: lib/module-body/module-body.test.ts checks the functions.
import type { DragDropMode, DragDropModuleData, DragDropStep } from "../../../contract/index";
import type { BodyExt } from "../../../lib/module-body/body";
import { dragDropBodyExt } from "../../../lib/module-body/drag-drop";

export type RawData = DragDropModuleData;
export type Mode = DragDropMode;
export type Step = DragDropStep;

/** BodyExt, BodyConvert and TryFrom<Body> of drag_drop::ModuleData. */
export const dragDropBody: BodyExt<RawData, Mode, Step> = dragDropBodyExt;
