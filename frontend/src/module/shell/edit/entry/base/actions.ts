// Step changes of a module editor, and leaving for the publish page.
//
// Owns: AppBase's actions (components/src/module/_common/edit/entry/base/actions.rs).
// Consumers: nav.tsx, regular.tsx (Continue), the header controller (Preview), preview.tsx.
// Cases: MODULE step cases of every editor; actions.test.ts.
import { postToAssetEditor } from "../../../../../lib/iframe";
import { isPreview } from "../../../../../lib/module-body/body";
import { logInfo } from "../../log";
import type { BaseExt } from "../strategy";
import type { AppBase } from "./state";

/**
 * AppBase::try_change_step.
 * Legacy behavior: components/src/module/_common/edit/entry/base/actions.rs:19-33:
 * - a step change is a history entry, so it is saved and undo can go back a step (PB-Q-base-04);
 * - leaving the preview is neither recorded nor saved (PB-Q-memory-02);
 * - a click on the current step also marks it completed and pushes an entry (PB-T070-shell-step-click-current).
 */
export function tryChangeStep<RawData, Mode, Step, Base extends BaseExt<Step>>(state: AppBase<RawData, Mode, Step, Base>, to: Step): void {
  const from = state.step.get();
  if (!state.base.allowedStepChange(from, to)) return;
  if (!isPreview(state.body.steps, from)) {
    state.stepsCompleted.update((completed) => new Set(completed).add(from));
    state.history.pushModify((raw) => {
      state.body.setEditorStateStep(raw, to);
      state.body.insertEditorStateStepCompleted(raw, from);
    });
  }
  state.step.setNeq(to);
}

/** AppBase::navigate_to_publish. */
export function navigateToPublish(): void {
  if (!postToAssetEditor("Publish").ok) logInfo("Couldn't post message to top!");
}
