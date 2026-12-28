// Which lines the menu of a sidebar spot has (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/jig/menu/dom.rs:55-96).
// Consumer: jig-menu.tsx. Cases: spot.test.ts.
import type { ModuleKind } from "../../../../../../../contract/index";
import { isModuleVisible } from "../../../../../../../lib/visibility";
import { canMoveDown, type SpotState } from "../../spot/state";

export type SpotMenuLine = "edit" | "move-up" | "move-down" | "duplicate" | "delete";

/** The kinds that share their content: "Duplicate content as" offers the other three. */
export const CARD_KINDS: readonly ModuleKind[] = ["Memory", "Flashcards", "Matching", "CardQuiz"];

/** The lines of the first section, tracked. The cover cannot move, be copied or be deleted; a hidden activity cannot be copied. */
export function menuLines(state: SpotState): readonly SpotMenuLine[] {
  if (state.index === 0) return ["edit"];
  if (state.spot.module === null) return ["delete"];
  return [
    "edit",
    ...(state.index > 1 ? (["move-up"] as const) : []),
    ...(canMoveDown(state) ? (["move-down"] as const) : []),
    ...(isModuleVisible(state.spot.module.kind) ? (["duplicate"] as const) : []),
    "delete",
  ];
}

/** The kinds of "Duplicate content as", tracked: none for a module that is not a card module, nor the hidden ones. */
export function duplicateAsKinds(kind: ModuleKind): readonly ModuleKind[] {
  return CARD_KINDS.includes(kind) ? CARD_KINDS.filter((other) => other !== kind && isModuleVisible(other)) : [];
}
