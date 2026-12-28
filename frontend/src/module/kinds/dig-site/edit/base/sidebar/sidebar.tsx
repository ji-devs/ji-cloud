// The sidebar of the open step: the period, the chosen artifact, or the settings and instructions. The preview has none.
//
// Consumers: ../../state.ts. Cases: ../../editor.test.tsx.
import type { JSX } from "@solidjs/web";
import type { SidebarState } from "../../../../../groups/design/edit/kind/base/sidebar/state";
import { StepSidebar } from "../../../../../groups/design/edit/kind/base/sidebar/step-sidebar";
import type { Base } from "../state";
import { ArtifactStep } from "./artifact-step";
import { PeriodStep } from "./period-step";
import { SettingsStep } from "./settings-step";

const STEPS = { One: PeriodStep, Two: ArtifactStep, Three: SettingsStep, Four: undefined };

export function DigSiteSidebar(props: { readonly state: SidebarState<Base> }): JSX.Element {
  return <StepSidebar state={props.state} steps={STEPS} />;
}
