// The fourth step's sidebar: play settings, instructions and feedback.
//
// Owns: entry/module/find-answer/edit/src/base/sidebar/step_4/dom.rs.
// Consumers: ../sidebar.tsx. Cases: ../sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import type { SidebarState } from "../../../../../../groups/design/edit/kind/base/sidebar/state";
import { StepTabs } from "../../../../../../groups/design/edit/kind/base/sidebar/step-tabs";
import { InstructionsEditor } from "../../../../../../systems/instructions/editor/editor";
import type { Base } from "../../state";
import { PlaySettings } from "./play-settings/play-settings";
import { createStep4, nextKind, openTab, type Step4Tab } from "./state";

export function Step4(props: { readonly sidebar: SidebarState<Base> }): JSX.Element {
  const sidebar = untrack(() => props.sidebar);
  const state = createStep4(sidebar);
  sidebar.base.continueNextFn.set(() => {
    const kind = nextKind(state);
    if (kind === undefined) return false;
    openTab(state, kind);
    return true;
  });
  return (
    <StepTabs<Step4Tab>
      tab={state.tab}
      tabKind={sidebar.tabKind}
      kinds={["play-settings", "instructions", "feedback"]}
      sizeable
      inheritOverflow
      onOpenTab={(kind) => openTab(state, kind)}
    >
      {(tab) => (tab.kind === "play-settings" ? <PlaySettings state={tab.settings} /> : <InstructionsEditor state={tab.editor} />)}
    </StepTabs>
  );
}
