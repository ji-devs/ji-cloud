// One side of a printed card: its text or picture above the Ji logo; and the scissors on the cutting line.
//
// Owns: what module-card-print-single and module-card-print-double have in common
// (elements/src/module/_groups/cards/edit/print/{single,double}.ts render).
// Consumers: module-card-print-single.tsx, module-card-print-double.tsx. Cases: print.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { mediaUi } from "../../../../../../lib/path";
import { iconGlyphs } from "../../../../../../ui/fa-icon/fa-icon";
import type { PrintSide } from "./types";

const SCISSORS_ICON = "fa-solid fa-scissors";
const SIGNATURE_LOGO = "module/_common/edit/post-preview/print/signature-logo.svg";

/** The URL of the logo under every printed card and on a printed design. */
export function signatureLogoUrl(): string {
  return mediaUi(SIGNATURE_LOGO);
}

export function Scissors(): JSX.Element {
  return (
    <span class="scissors">
      {" "}
      <i style={iconGlyphs(SCISSORS_ICON)} />
      {" "}
    </span>
  );
}

export function PrintCardSide(props: { readonly side: PrintSide; readonly fonts: string }): JSX.Element {
  return (
    <>
      <Show when={props.side.kind === "text"} fallback={<img class="image" src={props.side.card} />}>
        <div class="text" style={{ "font-family": props.fonts }}>
          {props.side.card}
        </div>
      </Show>
      <div class="signature">
        <span class="logo">
          {/* No page origin is the print frame's own (about:blank), so the logo is always cross-origin. */}
          <img draggable="true" crossorigin="anonymous" src={signatureLogoUrl()} />
        </span>
      </div>
    </>
  );
}
