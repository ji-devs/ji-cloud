// What the player and the editor share about items beside their geometry.
//
// Owns: Attempts::allows_another, BuiltInSet::has_case and DEFAULT_LANE_WIDTH of
// shared/rust/src/domain/module/body/tracing.rs, and what the items of a source are called (_common/src/board.rs ItemNoun).
// Consumers: play and edit of this kind. Cases: items.test.ts.
import type { Attempts, BuiltInSet, ItemSource } from "../../../../contract/index";

/** Lane width of an item that has none of its own, in glyph units. */
export const DEFAULT_LANE_WIDTH = 160;

/** Attempts::allows_another */
export function allowsAnother(attempts: Attempts, tries: number): boolean {
  return attempts === "Unlimited" || tries < attempts.Limited;
}

/** BuiltInSet::has_case */
export function hasCase(set: BuiltInSet): boolean {
  return set === "English";
}

/** What the items of an activity are called: shapes are the built-in ones and the uploaded ones. */
export type ItemNoun = "Letter" | "Number" | "Shape";

export function nounForSource(source: ItemSource): ItemNoun {
  if (source === "Upload") return "Shape";
  if ("SharedAlphabet" in source) return "Letter";
  if (source.BuiltIn.set === "Numbers") return "Number";
  return source.BuiltIn.set === "Shapes" ? "Shape" : "Letter";
}
