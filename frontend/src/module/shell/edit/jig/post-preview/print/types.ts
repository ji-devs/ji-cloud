// The content of one printed card side (elements/src/module/_groups/cards/edit/print/types.ts).
//
// Owns: CardKind and PrintSide. Consumers: cards.tsx and the module-card-print-* components. Cases: print.test.tsx.

export type CardKind = "text" | "image";

export interface PrintSide {
  /** The text, or the URL of the picture. */
  readonly card: string;
  readonly kind: CardKind;
}
