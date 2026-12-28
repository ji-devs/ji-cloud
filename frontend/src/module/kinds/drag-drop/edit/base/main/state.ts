// The stage of the Drag & Drop editor: what it shows follows the phases that the sidebar sets.
//
// Owns: entry/module/drag-drop/edit/src/base/main/state.rs. Consumers: main.tsx, ../init.ts. Cases: main.test.tsx.
import type { Sidebar } from "../sidebar/state";
import type { Base } from "../state";

export interface MainState {
  readonly base: Base;
  readonly sidebar: Sidebar;
}

export function createMain(base: Base, sidebar: Sidebar): MainState {
  return { base, sidebar };
}
