// The settings step's sidebar of Embed and Video: the settings of the embed and the instructions.
//
// Owns: entry/module/{embed,video}/edit/src/base/sidebar/step_3/dom.rs.
// Consumers: kinds/{embed,video}/edit/state.ts. Cases: step-3-embed-video.test.tsx.
import type { JSX } from "@solidjs/web";
import { EmbedSettings } from "../../../../embed/settings/settings";
import { InstructionsEditor } from "../../../../../../../systems/instructions/editor/editor";
import { StepTabs } from "../step-tabs";
import { createTab, nextKind, type Step3State, type Step3Tab } from "./state-embed-video";

export interface Step3EmbedVideoProps {
  /** Read once. */
  readonly state: Step3State;
}

export function Step3EmbedVideo(props: Step3EmbedVideoProps): JSX.Element {
  const { state } = props;
  const { base, tabKind } = state.sidebar;
  const openTab = (kind: Step3Tab["kind"]): void => state.tab.set(createTab(base, kind, state.noun));
  base.canContinue.setNeq(true);
  base.continueNextFn.set(() => {
    const kind = nextKind(state);
    if (kind === undefined) return false;
    openTab(kind);
    return true;
  });
  return (
    <StepTabs tab={state.tab} tabKind={tabKind} kinds={["play-settings", "instructions"]} sizeable={false} inheritOverflow onOpenTab={openTab}>
      {(tab) => (tab.kind === "play-settings" ? <EmbedSettings state={tab.settings} /> : <InstructionsEditor state={tab.editor} />)}
    </StepTabs>
  );
}
