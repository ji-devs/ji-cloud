// The sidebar of the Listen & Learn editor: its four steps in the board editors' sidebar.
//
// Owns: the steps that entry/module/tapping-board/edit/src/base/sidebar/dom.rs renders, each over its own new state.
// Consumers: ../../state.ts. Cases: sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { SidebarBoard } from "../../../../../groups/design/edit/kind/base/sidebar/sidebar-board";
import type { SidebarState } from "../../../../../groups/design/edit/kind/base/sidebar/state";
import { createStep1 } from "../../../../../groups/design/edit/kind/base/sidebar/step-1/state";
import { Step1 } from "../../../../../groups/design/edit/kind/base/sidebar/step-1/step-1";
import { createStep2 } from "../../../../../groups/design/edit/kind/base/sidebar/step-2/state";
import { Step2FindAnswerTappingBoard } from "../../../../../groups/design/edit/kind/base/sidebar/step-2/step-2-find-answer-tapping-board";
import { settings as debugSettings } from "../../debug";
import type { Base } from "../state";
import { Step3 } from "./step-3/step-3";
import { Step4 } from "./step-4/step-4";

interface StepProps {
  readonly sidebar: SidebarState<Base>;
}

const STEPS = {
  One: (props: StepProps): JSX.Element => <Step1 state={createStep1(untrack(() => props.sidebar))} />,
  Two: (props: StepProps): JSX.Element => <Step2FindAnswerTappingBoard state={createStep2(untrack(() => props.sidebar), debugSettings().contentTab)} />,
  Three: Step3,
  Four: Step4,
};

export function TappingBoardSidebar(props: { readonly state: SidebarState<Base> }): JSX.Element {
  return <SidebarBoard<SidebarState<Base>> state={props.state} steps={STEPS} />;
}
