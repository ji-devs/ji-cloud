// Step changes of a module editor, and leaving for the publish page.
//
// Owns: AppBase's actions (components/src/module/_common/edit/entry/base/actions.rs).
// Consumers: nav.tsx, regular.tsx (Continue), the header controller (Preview), preview.tsx.
// Cases: MODULE step cases of every editor; actions.test.ts.
import type { Asset } from "../../../../../contract/index";
import { postToAssetEditor } from "../../../../../lib/iframe";
import { isPreview } from "../../../../../lib/module-body/body";
import { logInfo } from "../../log";
import type { BaseExt } from "../strategy";
import type { AppBase } from "./state";

/** Whether the asset was published: a save would show it as a draft until it is published again. */
export function isPublished(asset: Asset): boolean {
  if ("jig" in asset) return asset.jig.publishedAt !== null;
  if ("resource" in asset) return asset.resource.publishedAt !== null;
  if ("playlist" in asset) return asset.playlist.publishedAt !== null;
  return asset.course.publishedAt !== null;
}

/**
 * AppBase::try_change_step. The step is kept in the module, so that it opens there again, but it is no change for undo.
 * In a published asset it waits for the next change, as looking at an activity changes nothing.
 */
export function tryChangeStep<RawData, Mode, Step, Base extends BaseExt<Step>>(state: AppBase<RawData, Mode, Step, Base>, to: Step): void {
  const from = state.step.get();
  if (from === to || !state.base.allowedStepChange(from, to)) return;
  const isCompleted = !isPreview(state.body.steps, from);
  if (isCompleted) state.stepsCompleted.update((completed) => new Set(completed).add(from));
  const modify = (raw: RawData): void => {
    state.body.setEditorStateStep(raw, to);
    if (isCompleted) state.body.insertEditorStateStepCompleted(raw, from);
  };
  if (isPublished(state.asset)) state.history.changeCurrent(modify);
  else state.history.saveCurrentModify(modify);
  state.step.setNeq(to);
}

/** AppBase::navigate_to_publish. */
export function navigateToPublish(): void {
  if (!postToAssetEditor("Publish").ok) logInfo("Couldn't post message to top!");
}
