// The fourth step's sidebar, beside the finished scene: play settings, instructions and feedback.
//
// Owns: entry/module/drag-drop/edit/src/base/sidebar/step_4/dom.rs.
// Consumers: ../../init.ts. Cases: ../sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { StepTabs } from "../../../../../../groups/design/edit/kind/base/sidebar/step-tabs";
import { InstructionsEditor } from "../../../../../../systems/instructions/editor/editor";
import { setPhases, type Sidebar } from "../state";
import { PlaySettings } from "./play-settings/play-settings";
import { createStep4, nextKind, openTab, type Step4Tab } from "./state";

export function Step4(props: { readonly sidebar: Sidebar }): JSX.Element {
  const sidebar = untrack(() => props.sidebar);
  const state = createStep4(sidebar);
  setPhases(sidebar, { kind: "Static" }, undefined);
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
