// What the design layer is made of, before it is drawn. Consumers: ../base.tsx, design.tsx.
import type { Base } from "../state";
import { createSticker, type Sticker } from "./sticker/state";

export interface Design {
  readonly base: Base;
  readonly stickers: readonly Sticker[];
}

/** Starts the loads of the animations and adds their start listeners. */
export function createDesign(base: Base): Design {
  return { base, stickers: base.slide.design.stickers.map((raw) => createSticker(base, raw)) };
}
