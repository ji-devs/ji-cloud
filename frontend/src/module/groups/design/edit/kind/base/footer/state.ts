// The footer of the design editors, which adds nothing to the shell's.
//
// Owns: Footer of entry/module/<kind>/edit/src/base/footer/{state,dom}.rs, the same in every design kind, Tracing and Word Puzzles.
// Consumers: base/actions.ts of the kinds and of this directory.
import type { DomRenderable } from "../../../../../../shell/edit/entry/strategy";

export function createFooter(): DomRenderable {
  return { render: () => null };
}
