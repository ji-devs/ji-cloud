// The card that follows the pointer while a JIG is dragged to the playlist
// (frontend/apps/crates/entry/asset/edit/src/edit/playlist/playlist_selection/dom.rs:86-123). Consumer:
// playlist-selection.tsx.
import type { JSX } from "@solidjs/web";
import type { JigResponse } from "../../../../../../contract/index";
import type { Drag } from "../../../../../../lib/drag";
import { onWindowCapture } from "../../../../../../lib/listen";
import { AssetCard } from "../../../../../../ui/asset-card/asset-card";
import { drop, type PlaylistSelectionState } from "./state";

export interface DraggedJigProps {
  /** Both read once: a new drag is a new card. */
  readonly state: PlaylistSelectionState;
  readonly drag: Drag<JigResponse>;
}

export function DraggedJig(props: DraggedJigProps): JSX.Element {
  const { state, drag } = props;
  onWindowCapture("pointermove", (event) => {
    if (event.isPrimary) drag.update(event.clientX, event.clientY);
  });
  onWindowCapture("pointerup", (event) => {
    if (event.isPrimary) drop(state, drag, event.clientX, event.clientY);
  });
  onWindowCapture("pointercancel", (event) => {
    if (!event.isPrimary) return;
    drag.cancel();
    state.drag.set(null);
  });
  return (
    <div data-slot="dragging" style={{ transform: drag.transformSignal() }}>
      <AssetCard asset={{ jig: drag.data }} bottomIndicator="Author" dense />
    </div>
  );
}
