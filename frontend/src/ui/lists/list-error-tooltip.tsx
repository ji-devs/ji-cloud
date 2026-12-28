// The tooltip a word list opens when it has too few rows, or with what there is to know about an uploaded file.
//
// Owns: the TooltipState that components/src/lists/{single,dual}/dom.rs and lists/upload/mod.rs:79-94 build, and how the cards editor shows it.
// Consumers: ui/lists/{single,dual} make a ListError, groups/cards/edit/overlay shows it.
import type { JSX } from "@solidjs/web";
import { OverlayTooltipError } from "../overlay-tooltip-error/overlay-tooltip-error";

export interface ListError {
  readonly target: HTMLElement;
  readonly body: string;
  readonly onClose: () => void;
}

/** Rendered inside an overlay container. */
export interface ListErrorTooltipProps {
  error: ListError;
}

export function ListErrorTooltip(props: ListErrorTooltipProps): JSX.Element {
  return (
    <OverlayTooltipError
      target={props.error.target}
      targetAnchor="mr"
      contentAnchor="oppositeH"
      strategy=""
      maxWidth={185}
      onClose={() => props.error.onClose()}
    >
      {props.error.body}
    </OverlayTooltipError>
  );
}
