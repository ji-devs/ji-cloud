// The sidebar of the open step: the words, the look, or the settings and texts. The preview has none.
//
// Consumers: ../../state.ts. Cases: ../../editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import type { SidebarState } from "../../../../../groups/design/edit/kind/base/sidebar/state";
import { createStep1 } from "../../../../../groups/design/edit/kind/base/sidebar/step-1/state";
import { Step1 } from "../../../../../groups/design/edit/kind/base/sidebar/step-1/step-1";
import { StepSidebar } from "../../../../../groups/design/edit/kind/base/sidebar/step-sidebar";
import type { Base } from "../state";
import { ContentStep } from "./content-step";
import { SettingsStep } from "./settings-step";

const DesignStep = (props: { readonly sidebar: SidebarState<Base> }): JSX.Element => <Step1 state={createStep1(untrack(() => props.sidebar))} />;

const STEPS = { One: ContentStep, Two: DesignStep, Three: SettingsStep, Four: undefined };

export function SayItSidebar(props: { readonly state: SidebarState<Base> }): JSX.Element {
  return <StepSidebar state={props.state} steps={STEPS} />;
}
