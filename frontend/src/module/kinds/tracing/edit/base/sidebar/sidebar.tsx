// The sidebar of the tracing editor: the design, the content and the settings.
//
// Owns: entry/module/tracing/edit/src/base/sidebar/dom.rs. Consumers: ../../state.ts. Cases: sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { createStep1 } from "../../../../../groups/design/edit/kind/base/sidebar/step-1/state";
import { Step1 } from "../../../../../groups/design/edit/kind/base/sidebar/step-1/step-1";
import type { SidebarState } from "../../../../../groups/design/edit/kind/base/sidebar/state";
import { StepSidebar } from "../../../../../groups/design/edit/kind/base/sidebar/step-sidebar";
import type { Step } from "../../../body";
import type { Base } from "../state";
import { ContentStep } from "./content";
import { SettingsStep } from "./settings";

const STEPS = {
  One: (props: { readonly sidebar: SidebarState<Base> }): JSX.Element => <Step1 state={createStep1(untrack(() => props.sidebar))} />,
  Two: ContentStep,
  Three: SettingsStep,
  Four: undefined,
};

export function TracingSidebar(props: { readonly state: SidebarState<Base> }): JSX.Element {
  return <StepSidebar<Step, SidebarState<Base>> state={props.state} steps={STEPS} />;
}
