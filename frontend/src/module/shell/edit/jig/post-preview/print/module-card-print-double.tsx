// A printed card of Flashcards: both sides next to each other, to fold.
//
// Owns: elements/src/module/_groups/cards/edit/print/double.ts. It lives in the print frame, so its classes are
// print-styles.ts's. Consumers: cards.tsx. Cases: print.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs } from "../../../../../../ui/host";
import { PrintCardSide, Scissors } from "./print-card-side";
import type { PrintSide } from "./types";

export interface ModuleCardPrintDoubleProps {
  readonly sideA: PrintSide;
  readonly sideB: PrintSide;
  readonly fonts: string;
}

export function ModuleCardPrintDouble(props: ModuleCardPrintDoubleProps): JSX.Element {
  const root = hostAttrs("ModuleCardPrintDouble", "printDouble", () => undefined);
  return (
    <span {...root}>
      <Scissors />
      <div class="doubleCard">
        <div class="cardSide cardSideFirst">
          <PrintCardSide side={props.sideA} fonts={props.fonts} />
        </div>
        <div class="cardSide">
          <PrintCardSide side={props.sideB} fonts={props.fonts} />
        </div>
      </div>
    </span>
  );
}
