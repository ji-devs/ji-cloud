// The header of the design editors, which adds nothing to the shell's.
//
// Owns: Header of entry/module/<kind>/edit/src/base/header/{state,dom}.rs, the same in every design kind, Tracing and Word Puzzles.
// Consumers: base/actions.ts of the kinds and of this directory.
import type { DomRenderable } from "../../../../../../shell/edit/entry/strategy";

export function createHeader(): DomRenderable {
  return { render: () => null };
}
