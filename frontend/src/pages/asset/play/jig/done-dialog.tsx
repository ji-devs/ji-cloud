// The end of a play: the done popup with its actions (frontend/apps/crates/entry/asset/play/src/jig/dom.rs:593-681).
// Consumers: jig-player. Cases: jig-player.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { redirect } from "../../../../lib/routes";
import { DialogOverlay } from "../../../../ui/dialog-overlay/dialog-overlay";
import { ShareAsset } from "../../../../ui/share-asset/share-asset";
import { closePlayer, questionsToReviewOf, replayJig } from "./actions";
import { isInFrame } from "./in-frame";
import { JigPlayDoneAction } from "./jig-play-done-action";
import { JigPlayDonePopup } from "./jig-play-done-popup";
import type { JigPlayerState } from "./state";
import { scorePercentage } from "./view";

export interface DoneDialogProps {
  /** Read once. */
  state: JigPlayerState;
}

export function DoneDialog(props: DoneDialogProps): JSX.Element {
  const state = props.state;
  // Legacy behavior: whether the score shows is decided when the popup opens
  // (frontend/apps/crates/entry/asset/play/src/jig/dom.rs:606, PB-Q-asset-play-38).
  const scoring = state.scoring.get();
  const reviewItems = questionsToReviewOf(state);
  const exit = (): void => {
    if (isInFrame()) closePlayer();
    else redirect({ Home: "Home" });
  };
  return (
    <DialogOverlay open={true} autoClose={false}>
      <JigPlayDonePopup
        host={{ "data-testid": "player.done" }}
        // Legacy behavior: a point is shown as 100, while the percentage is of the points themselves
        // (frontend/apps/crates/entry/asset/play/src/jig/dom.rs:605-618, PB-Q-asset-play-17).
        score={scoring ? state.points.signal() * 100 : undefined}
        percentage={scoring ? scorePercentage(state.points.signal(), state.maxPoints.signal()) : undefined}
        reviewItems={reviewItems}
        actions={
          <>
            <JigPlayDoneAction kind="replay" host={{ "data-slot": "actions", ref: onCapture("click", () => replayJig(state)) }} />
            <Show when={!state.isStudent && state.jig.signal()} keyed>
              {(jig) => <ShareAsset asset={{ jig }} anchor={<JigPlayDoneAction kind="share" />} host={{ "data-slot": "actions" }} />}
            </Show>
            <JigPlayDoneAction kind="exit" host={{ "data-slot": "actions", ref: onCapture("click", exit) }} />
          </>
        }
      />
    </DialogOverlay>
  );
}
