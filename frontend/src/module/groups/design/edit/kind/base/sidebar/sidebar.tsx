// The sidebar of the design editors with three steps (Cover, Embed, Poster, Video): the sidebar of the open step.
//
// Owns: entry/module/{cover,embed,poster,video}/edit/src/base/sidebar/dom.rs. The three steps are the kind's.
// Consumers: kinds/<kind>/edit/state.ts. Cases: sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import type { Component } from "solid-js";
import { StepSidebar, type SidebarWithStep } from "./step-sidebar";

export type DesignStep = "One" | "Two" | "Three" | "Four";

export interface SidebarProps<State extends SidebarWithStep<DesignStep>> {
  /** Read once. */
  readonly state: State;
  /** The kind's render of steps 1 to 3; each makes its own step state. Read once. */
  readonly steps: Readonly<Record<Exclude<DesignStep, "Four">, Component<{ readonly sidebar: State }>>>;
}

/** The preview step has no sidebar. */
export function Sidebar<State extends SidebarWithStep<DesignStep>>(props: SidebarProps<State>): JSX.Element {
  return <StepSidebar state={props.state} steps={{ ...props.steps, Four: undefined }} />;
}
