// The third step: which items can be dragged, their audio, the areas, and which item belongs where. Its open tab.
//
// Owns: entry/module/drag-drop/edit/src/base/sidebar/step_3/state.rs.
// Consumers: ./step-3.tsx. Cases: ../sidebar.test.tsx.
import { createMutable, type Mutable } from "../../../../../../../lib/mutable";
import { createMainDrag } from "../../main/drag/state";
import { createMainSelect } from "../../main/select/state";
import { setPhases, type Sidebar } from "../state";

export type Step3TabKind = "select" | "audio" | "trace" | "place";

/** A new object is a new tab body, also when the open tab is clicked. */
export interface Step3Tab {
  readonly kind: Step3TabKind;
}

export interface Step3State {
  readonly sidebar: Sidebar;
  readonly tab: Mutable<Step3Tab>;
}

/** Step3::new. */
export function createStep3(sidebar: Sidebar): Step3State {
  return { sidebar, tab: createMutable<Step3Tab>({ kind: "select" }) };
}

const NEXT: Readonly<Record<Step3TabKind, Step3TabKind | undefined>> = { select: "audio", audio: "trace", trace: "place", place: undefined };

/** next_kind: the tab Continue opens; undefined on the last one. */
export function nextKind(state: Step3State): Step3TabKind | undefined {
  return NEXT[state.tab.get().kind];
}

export function openTab(state: Step3State, kind: Step3TabKind): void {
  state.tab.set({ kind });
}

/** What the stage shows for a tab. Select and Audio have the same stage, which stays when one follows the other. */
export function showOnStage({ sidebar }: Step3State, { kind }: Step3Tab): void {
  sidebar.base.choosesItems.setNeq(kind === "select");
  switch (kind) {
    case "select":
    case "audio":
      return setPhases(sidebar, { kind: "Select", state: createMainSelect(sidebar.base) }, undefined);
    case "trace":
      return setPhases(sidebar, { kind: "Static" }, "Edit");
    case "place":
      return setPhases(sidebar, { kind: "Drag", state: createMainDrag(sidebar.base) }, "Show");
  }
}
