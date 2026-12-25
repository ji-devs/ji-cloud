// "See details" of a turn: what was sent to the image services, for checking a result that came out wrong (details_toggle of
// admin/src/images/meta/sections/ai_edit/dom.rs). Consumer: messages.tsx, for runs with service calls.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { ImageAiRun } from "../../../../../../contract/index";
import { onCapture } from "../../../../../../lib/listen";
import type { AiEditState } from "./state";
import { detailsOf } from "./texts";

const STR_SEE_DETAILS = "See details";
const STR_HIDE_DETAILS = "Hide details";

export interface RunDetailsProps {
  /** Both read once. */
  state: AiEditState;
  run: ImageAiRun;
}

export function RunDetails(props: RunDetailsProps): JSX.Element {
  const { state, run } = props;
  const isShown = (): boolean => state.shownDetails.signal().has(run.id);
  const toggle = (): void => {
    state.shownDetails.update((before) => {
      const after = new Set(before);
      if (!after.delete(run.id)) after.add(run.id);
      return after;
    });
  };
  return (
    <div data-slot="lines">
      <span style={{ cursor: "pointer", color: "var(--main-blue)", "font-size": "12px" }} ref={onCapture("click", toggle)}>
        {isShown() ? STR_HIDE_DETAILS : STR_SEE_DETAILS}
      </span>
      <Show when={isShown()}>
        <div style={{ "margin-top": "4px", "white-space": "pre-wrap", color: "var(--dark-gray-5)" }}>{detailsOf(run)}</div>
      </Show>
    </div>
  );
}
