// The sidebar of the Cover editor: its three steps in the design editors' sidebar.
//
// Owns: the steps that entry/module/cover/edit/src/base/sidebar/dom.rs renders, each over its own new state.
// Consumers: ../../state.ts. Cases: sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { Sidebar } from "../../../../../groups/design/edit/kind/base/sidebar/sidebar";
import type { SidebarState } from "../../../../../groups/design/edit/kind/base/sidebar/state";
import { createStep1 } from "../../../../../groups/design/edit/kind/base/sidebar/step-1/state";
import { Step1 } from "../../../../../groups/design/edit/kind/base/sidebar/step-1/step-1";
import { Step2CoverPoster } from "../../../../../groups/design/edit/kind/base/sidebar/step-2/step-2-cover-poster";
import { createStep3 } from "../../../../../groups/design/edit/kind/base/sidebar/step-3/state-cover-poster";
import { Step3CoverPoster } from "../../../../../groups/design/edit/kind/base/sidebar/step-3/step-3-cover-poster";
import type { Base } from "../state";
import { createStep2 } from "./step-2/state";
import { PlaySettings } from "./step-3/play-settings/play-settings";

interface StepProps {
  readonly sidebar: SidebarState<Base>;
}

const STEPS = {
  One: (props: StepProps): JSX.Element => <Step1 state={createStep1(untrack(() => props.sidebar))} />,
  Two: (props: StepProps): JSX.Element => <Step2CoverPoster state={createStep2(untrack(() => props.sidebar))} />,
  Three: (props: StepProps): JSX.Element => <Step3CoverPoster state={createStep3(untrack(() => props.sidebar))} PlaySettings={PlaySettings} />,
};

export function CoverSidebar(props: { readonly state: SidebarState<Base> }): JSX.Element {
  return <Sidebar state={props.state} steps={STEPS} />;
}
