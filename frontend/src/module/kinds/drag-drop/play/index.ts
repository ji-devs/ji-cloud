// The Drag & Drop player as the play shell takes it.
//
// Owns: entry/module/drag-drop/play/src/state.rs (create_state) and the kind's strategy object.
// Consumers: entries/module/drag-drop/play. Cases: index.test.tsx.
import type { PlayKind } from "../../../shell/play/entry/state";
import { createSkipPlayOpts } from "../../../shell/play/kind/state-drag-drop-matching";
import { startPlayer } from "../../../shell/play/kind/start";
import { dragDropBody, type Mode, type RawData, type Step } from "../body";
import { DragDropView } from "./base/base";
import { createBase, type Base } from "./base/state";
import { init, settings } from "./debug";
import { decodeRaw } from "./raw-data";

export const dragDropPlay: PlayKind<RawData, Mode, Step, Base> = {
  kind: "DragDrop",
  body: dragDropBody,
  createOpts: (assetId, moduleId) => {
    init(assetId);
    return createSkipPlayOpts(assetId, moduleId, settings());
  },
  decodeRaw,
  initFromRaw: createBase,
  View: DragDropView,
};

/** The bundle's start (lib.rs main_js). */
export function startDragDropPlay(): Promise<void> {
  return startPlayer(dragDropPlay);
}
