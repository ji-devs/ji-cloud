// The content step's sidebar of Find the Answer and Listen & Learn: a tab that adds texts and a tab that adds images.
//
// Owns: entry/module/{find-answer,tapping-board}/edit/src/base/sidebar/step_2/dom.rs.
// Consumers: the sidebar of those kinds. Cases: step-2.test.tsx.
import type { JSX } from "@solidjs/web";
import { ImageSearch } from "../../../../../../../systems/image-search/image-search";
import { TextEditorControlsPanel } from "../../../../../../../systems/text/text-editor-controls/controls";
import { StepTabs } from "../step-tabs";
import { dropTab, nextKind, openTab, type Step2State } from "./state";

export interface Step2FindAnswerTappingBoardProps<Sticker> {
  /** Read once. */
  readonly state: Step2State<Sticker>;
}

export function Step2FindAnswerTappingBoard<Sticker>(props: Step2FindAnswerTappingBoardProps<Sticker>): JSX.Element {
  const { state } = props;
  const { base, tabKind } = state.sidebar;
  base.continueNextFn.set(
    () => {
      const kind = nextKind(state.tab.get().kind);
      if (kind === undefined) return false;
      openTab(state, kind);
      return true;
    },
    () => dropTab(state.tab.get()),
  );
  return (
    <StepTabs tab={state.tab} tabKind={tabKind} kinds={["text", "image"]} sizeable={false} onOpenTab={(kind) => openTab(state, kind)}>
      {(tab) => (tab.kind === "text" ? <TextEditorControlsPanel editor={base.textEditor} /> : <ImageSearch state={tab.images} />)}
    </StepTabs>
  );
}
