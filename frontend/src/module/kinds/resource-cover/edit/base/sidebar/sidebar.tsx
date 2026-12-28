// The sidebar of the Resource Cover editor: the theme and background step, then the content step.
//
// Owns: entry/module/resource-cover/edit/src/base/sidebar/dom.rs. Consumers: ../../state.ts.
// Differs from cover: entry/module/resource-cover/edit/src/base/sidebar/dom.rs:22-26: there is no settings step.
// Cases: sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import type { SidebarState } from "../../../../../groups/design/edit/kind/base/sidebar/state";
import { createStep1 } from "../../../../../groups/design/edit/kind/base/sidebar/step-1/state";
import { Step1 as DesignStep1 } from "../../../../../groups/design/edit/kind/base/sidebar/step-1/step-1";
import { StepSidebar } from "../../../../../groups/design/edit/kind/base/sidebar/step-sidebar";
import type { Step } from "../../../body";
import type { Base } from "../state";
import { createStep2 } from "./step-2/state";
import { Step2 as ContentStep } from "./step-2/step-2";

interface StepProps {
  readonly sidebar: SidebarState<Base>;
}

function Step1(props: StepProps): JSX.Element {
  return <DesignStep1 state={createStep1(props.sidebar)} />;
}

function Step2(props: StepProps): JSX.Element {
  return <ContentStep state={createStep2(props.sidebar)} />;
}

export function Sidebar(props: { readonly state: SidebarState<Base> }): JSX.Element {
  return <StepSidebar<Step, SidebarState<Base>> state={props.state} steps={{ One: Step1, Two: Step2, Three: undefined }} />;
}
