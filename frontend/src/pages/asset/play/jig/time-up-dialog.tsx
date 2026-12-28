// The end of a module's time (frontend/apps/crates/entry/asset/play/src/jig/dom.rs:683-727).
// Consumers: jig-player. Cases: jig-player.test.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../../../lib/listen";
import { DialogOverlay } from "../../../../ui/dialog-overlay/dialog-overlay";
import { navigateForwardOrHandle, reloadModule, setModuleAssist } from "./actions";
import { JigPlayDoneAction } from "./jig-play-done-action";
import { JigPlayTimeUpPopup } from "./jig-play-time-up-popup";
import type { JigPlayerState } from "./state";

export interface TimeUpDialogProps {
  /** Read once. */
  state: JigPlayerState;
}

export function TimeUpDialog(props: TimeUpDialogProps): JSX.Element {
  const state = props.state;
  const replay = (): void => {
    // The assist must not open again once the module has reloaded.
    setModuleAssist(state, undefined);
    reloadModule(state);
  };
  // Legacy behavior: which action shows is decided when the popup opens
  // (frontend/apps/crates/entry/asset/play/src/jig/dom.rs:699,710, PB-Q-asset-play-38).
  const action = state.scoring.get() ? (
    <JigPlayDoneAction kind="continue" host={{ "data-slot": "actions", ref: onCapture("click", () => navigateForwardOrHandle(state)) }} />
  ) : (
    <JigPlayDoneAction kind="replay" host={{ "data-slot": "actions", ref: onCapture("click", replay) }} />
  );
  return (
    <DialogOverlay open={true} autoClose={false}>
      <JigPlayTimeUpPopup actions={action} />
    </DialogOverlay>
  );
}
