// The red tooltip that says why the third step cannot be left yet.
//
// Owns: the two overlay-tooltip-error of entry/module/find-answer/edit/src/base/sidebar/step_3/dom.rs:185-207,574-598.
// Consumers: ./step-3.tsx, ./question.tsx. Cases: step-3.test.tsx.
import type { JSX } from "@solidjs/web";
import { OverlayHandle } from "../../../../../../../ui/overlay/overlay-handle";
import { OverlayTooltipError } from "../../../../../../../ui/overlay-tooltip-error/overlay-tooltip-error";
import type { Base } from "../../state";

export interface InvalidTooltipProps {
  readonly base: Base;
  readonly text: string;
  /** Read when the tooltip opens. */
  readonly target: () => HTMLElement | undefined;
}

export function InvalidTooltip(props: InvalidTooltipProps): JSX.Element {
  return (
    <OverlayHandle>
      <OverlayTooltipError
        target={props.target()}
        targetAnchor="tr"
        contentAnchor="oppositeH"
        strategy="track"
        host={{ style: { width: "700px" } }}
        onClose={() => props.base.isValid.set({ kind: "Valid" })}
      >
        {props.text}
      </OverlayTooltipError>
    </OverlayHandle>
  );
}
