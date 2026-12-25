// The settings step's sidebar of Cover and Poster: the play settings and the instructions.
//
// Owns: entry/module/{cover,poster}/edit/src/base/sidebar/step_3/dom.rs. The play settings are drawn by the kind.
// Consumers: the sidebar of those kinds. Cases: step-3.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack, type Component } from "solid-js";
import { InstructionsEditor } from "../../../../../../../systems/instructions/editor/editor";
import { StepTabs } from "../step-tabs";
import type { PlaySettingsState } from "./play-settings/state";
import { createTab, nextKind, type Step3Base, type Step3State, type Step3Tab } from "./state-cover-poster";

export interface Step3CoverPosterProps<Base extends Step3Base> {
  /** Read once. */
  readonly state: Step3State<Base>;
  /** The kind's play_settings/dom.rs render. Read once. */
  readonly PlaySettings: Component<{ readonly state: PlaySettingsState<Base> }>;
}

export function Step3CoverPoster<Base extends Step3Base>(props: Step3CoverPosterProps<Base>): JSX.Element {
  const { state, PlaySettings } = untrack(() => ({ state: props.state, PlaySettings: props.PlaySettings }));
  const { base, tabKind } = state.sidebar;
  const openTab = (kind: Step3Tab<Base>["kind"]): void => state.tab.set(createTab(base, kind));
  base.continueNextFn.set(() => {
    const kind = nextKind(state);
    if (kind === undefined) return false;
    openTab(kind);
    return true;
  });
  return (
    <StepTabs tab={state.tab} tabKind={tabKind} kinds={["play-settings", "instructions"]} sizeable={false} inheritOverflow onOpenTab={openTab}>
      {(tab) => (tab.kind === "play-settings" ? <PlaySettings state={tab.settings} /> : <InstructionsEditor state={tab.editor} />)}
    </StepTabs>
  );
}
