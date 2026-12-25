// The content step's sidebar of the Resource Cover editor: a tab that adds texts and a tab that adds images.
//
// Owns: entry/module/resource-cover/edit/src/base/sidebar/step_2/dom.rs. Consumers: ../sidebar.tsx.
// Differs from cover: entry/module/resource-cover/edit/src/base/sidebar/step_2/dom.rs:8-31: Continue has nothing to do in
// this step, so the step sets no function for it.
// Cases: ../sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { StepTabs } from "../../../../../../groups/design/edit/kind/base/sidebar/step-tabs";
import { ImageSearch } from "../../../../../../systems/image-search/image-search";
import { TextEditorControlsPanel } from "../../../../../../systems/text/text-editor-controls/controls";
import { createTab, type Step2State } from "./state";

export interface Step2Props {
  /** Read once. */
  readonly state: Step2State;
}

export function Step2(props: Step2Props): JSX.Element {
  const { sidebar, tab } = untrack(() => props.state);
  const { base, tabKind } = sidebar;
  return (
    <StepTabs tab={tab} tabKind={tabKind} kinds={["text", "image"]} sizeable={false} onOpenTab={(kind) => tab.set(createTab(base, kind))}>
      {(open) => (open.kind === "text" ? <TextEditorControlsPanel editor={base.textEditor} /> : <ImageSearch state={open.images} />)}
    </StepTabs>
  );
}
