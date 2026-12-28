// The module picker, the editor's landing page
// (frontend/apps/crates/entry/asset/edit/src/edit/jig/module_selection/dom.rs). Consumer: ../../edit-main.tsx.
// Cases: module-selection.test.ts (what is offered).
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { onCapture } from "../../../../../../lib/listen";
import { emitted, routedMemo } from "../../../../../../lib/routed";
import { isVisibilityKnown } from "../../../../../../lib/visibility";
import { aiCreatorAvailable } from "../../../../../../ui/ai-creator/ai-creator";
import { AiCreatorEditorButton } from "../../../../../../ui/ai-creator/ai-creator-editor-button";
import { ButtonRect } from "../../../../../../ui/button-rect/button-rect";
import { JigziHelp } from "../../../../../../ui/jigzi-help/jigzi-help";
import { goToRouteJig } from "../../actions";
import type { AssetEditState } from "../../state";
import { AssetEditJigSelection } from "./asset-edit-jig-selection";
import { DraggedModule } from "./dragged-module";
import { ModuleSelectionItem } from "./item/module-selection-item";
import { createModuleSelection, isEmptyJig, offeredKinds } from "./state";

const STR_TOOLTIP_TITLE = "Let's build your JIG!";
const STR_TOOLTIP_BODY = "Select an activity and drag it to the body of your JIG. You can change the order at any time.";
const STR_SHOW_ONBOARDING = "Take the tour";

export interface ModuleSelectionProps {
  /** Read once. */
  readonly editor: AssetEditState;
}

export function ModuleSelection(props: ModuleSelectionProps): JSX.Element {
  const { editor } = props;
  const state = createModuleSelection(editor);
  const available = aiCreatorAvailable();
  const showsAiCreator = routedMemo(() => available.signal() && isEmptyJig(editor));
  return (
    <AssetEditJigSelection
      host={{ "data-slot": "main" }}
      modules={
        // No spots at all is a JIG that is still loading. A hidden activity must not show for a moment.
        <Show when={editor.spots.signal().length > 0 && isVisibilityKnown()}>
          <For each={offeredKinds()}>{(kind) => <ModuleSelectionItem kind={kind} state={state} />}</For>
        </Show>
      }
      aiCreator={
        <Show when={emitted(showsAiCreator)}>
          <AiCreatorEditorButton host={{ ref: onCapture("click", () => goToRouteJig(editor, "AiCreator")) }} />
        </Show>
      }
      help={
        <JigziHelp
          host={{ "data-slot": "help" }}
          title={STR_TOOLTIP_TITLE}
          body={STR_TOOLTIP_BODY}
          showId="module-select"
          action={() => (
            <ButtonRect kind="text" color="green" host={{ ref: onCapture("click", () => editor.showOnboarding.setNeq(true)) }}>
              {STR_SHOW_ONBOARDING}
            </ButtonRect>
          )}
        />
      }
      dragged={
        <Show when={state.drag.signal()} keyed>
          {(drag) => <DraggedModule state={state} drag={drag} />}
        </Show>
      }
    />
  );
}
