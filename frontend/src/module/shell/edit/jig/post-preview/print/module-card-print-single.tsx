// A printed card of Memory, Matching and Card Quiz.
//
// Owns: elements/src/module/_groups/cards/edit/print/single.ts. It lives in the print frame, so its classes are
// print-styles.ts's. Consumers: cards.tsx. Cases: print.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs } from "../../../../../../ui/host";
import { PrintCardSide, Scissors } from "./print-card-side";
import type { PrintSide } from "./types";

export function ModuleCardPrintSingle(props: { readonly side: PrintSide; readonly fonts: string }): JSX.Element {
  const root = hostAttrs("ModuleCardPrintSingle", "printSingle", () => undefined);
  return (
    <span {...root}>
      <Scissors />
      <div class="singleCard">
        <PrintCardSide side={props.side} fonts={props.fonts} />
      </div>
    </span>
  );
}
