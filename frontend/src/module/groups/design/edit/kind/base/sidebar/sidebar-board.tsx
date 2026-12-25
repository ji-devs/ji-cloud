// The sidebar of the board editors (Drag & Drop, Find the Answer, Listen & Learn): the sidebar of the open step.
//
// Owns: entry/module/{drag-drop,find-answer,tapping-board}/edit/src/base/sidebar/dom.rs. The four steps are the kind's.
// Consumers: kinds/<board kind>/edit/base/actions.ts.
// Cases: sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import type { Component } from "solid-js";
import { StepSidebar, type SidebarWithStep } from "./step-sidebar";

export type BoardStep = "One" | "Two" | "Three" | "Four" | "Five";

export interface SidebarBoardProps<Sidebar extends SidebarWithStep<BoardStep>> {
  /** Read once. */
  readonly state: Sidebar;
  /** render_step_1 to render_step_4; each makes its own step state. Read once. */
  readonly steps: Readonly<Record<Exclude<BoardStep, "Five">, Component<{ readonly sidebar: Sidebar }>>>;
}

/** Legacy behavior: sidebar/dom.rs:25-33 (PB-Q-drag-drop-28): the preview step has no sidebar and leaves the state of the last step. */
export function SidebarBoard<Sidebar extends SidebarWithStep<BoardStep>>(props: SidebarBoardProps<Sidebar>): JSX.Element {
  return <StepSidebar state={props.state} steps={{ ...props.steps, Five: undefined }} />;
}
