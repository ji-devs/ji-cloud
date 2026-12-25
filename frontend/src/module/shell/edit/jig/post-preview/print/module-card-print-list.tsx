// The printed cards, in rows as wide as the paper.
//
// Owns: elements/src/module/_groups/cards/edit/print/list.ts. It lives in the print frame, so its classes are
// print-styles.ts's. Consumers: cards.tsx. Cases: print.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs } from "../../../../../../ui/host";

export function ModuleCardPrintList(props: { readonly children: JSX.Element }): JSX.Element {
  const root = hostAttrs("ModuleCardPrintList", "printList", () => undefined);
  return (
    <span {...root}>
      <div class="printCards">{props.children}</div>
    </span>
  );
}
