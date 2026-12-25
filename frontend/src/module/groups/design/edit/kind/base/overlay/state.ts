// The overlay of the design editors, which adds nothing to the shell's.
//
// Owns: Overlay of entry/module/<kind>/edit/src/base/overlay/{state,dom}.rs, the same in every design kind.
// Consumers: base/actions.ts of the kinds and of this directory.
import type { DomRenderable } from "../../../../../../shell/edit/entry/strategy";

export function createOverlay(): DomRenderable {
  return { render: () => null };
}
