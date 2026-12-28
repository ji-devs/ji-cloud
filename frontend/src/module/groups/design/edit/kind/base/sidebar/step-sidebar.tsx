// The sidebar of the open step, made again on every step change.
//
// Owns: what the two sidebar/dom.rs of the design kinds have in common. Consumers: ./sidebar.tsx, ./sidebar-board.tsx.
// Cases: sidebar.test.tsx.
import { Dynamic, type JSX } from "@solidjs/web";
import { Show, untrack, type Component } from "solid-js";
import type { Mutable } from "../../../../../../../lib/mutable";
import { keepTab } from "../../../../../../shell/edit/kept-tab";
import type { MenuTabKind } from "../../../../../../../ui/tabs/state";

export interface SidebarWithStep<Step> {
  readonly base: { readonly step: Pick<Mutable<Step>, "signal"> };
  readonly tabKind: Mutable<MenuTabKind | undefined>;
}

export interface StepSidebarProps<Step extends string, Sidebar extends SidebarWithStep<Step>> {
  /** Read once. */
  readonly state: Sidebar;
  /** Read once; undefined shows nothing. */
  readonly steps: Readonly<Record<Step, Component<{ readonly sidebar: Sidebar }> | undefined>>;
}

export function StepSidebar<Step extends string, Sidebar extends SidebarWithStep<Step>>(props: StepSidebarProps<Step, Sidebar>): JSX.Element {
  const { state, steps } = untrack(() => ({ state: props.state, steps: props.steps }));
  const firstStep = untrack(() => state.base.step.signal());
  return (
    <Show when={state.base.step.signal()} keyed>
      {(step) => {
        // Before the step is made, which opens its own first tab.
        state.tabKind.set(undefined);
        if (step !== firstStep) keepTab(undefined);
        return <Dynamic component={steps[step]} sidebar={state} />;
      }}
    </Show>
  );
}
