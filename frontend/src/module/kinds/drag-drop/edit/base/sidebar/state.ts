// The sidebar of the Drag & Drop editor: the open tab, and what the open step and tab put on the stage.
//
// Owns: entry/module/drag-drop/edit/src/base/sidebar/state.rs.
// Consumers: the steps, ../main/main.tsx, ../init.ts. Cases: sidebar.test.tsx.
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import type { MenuTabKind } from "../../../../../../ui/tabs/state";
import type { MainDrag } from "../main/drag/state";
import type { MainSelect } from "../main/select/state";
import type { Base } from "../state";

/** How the stickers are shown: edited, chosen for dragging, placed on their areas, or only seen. */
export type StickerPhase =
  | { readonly kind: "Scene" }
  | { readonly kind: "Select"; readonly state: MainSelect }
  | { readonly kind: "Drag"; readonly state: MainDrag }
  | { readonly kind: "Static" };

/** Whether the areas are edited or only seen; none without a phase. */
export type TracePhase = "Edit" | "Show";

export interface Sidebar {
  readonly base: Base;
  readonly tabKind: Mutable<MenuTabKind | undefined>;
  readonly stickerPhase: Mutable<StickerPhase | undefined>;
  readonly tracePhase: Mutable<TracePhase | undefined>;
}

export function createSidebar(base: Base): Sidebar {
  return {
    base,
    tabKind: createMutable<MenuTabKind | undefined>(undefined),
    stickerPhase: createMutable<StickerPhase | undefined>(undefined),
    tracePhase: createMutable<TracePhase | undefined>(undefined),
  };
}

/** Sets both phases; a sticker phase of the same kind stays, with the state it has (StickerPhase's PartialEq). */
export function setPhases(sidebar: Sidebar, stickerPhase: StickerPhase, tracePhase: TracePhase | undefined): void {
  if (sidebar.stickerPhase.get()?.kind !== stickerPhase.kind) sidebar.stickerPhase.set(stickerPhase);
  sidebar.tracePhase.setNeq(tracePhase);
}
