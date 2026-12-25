// Phase changes of the module editor, and saving: the update request, the completion message and the screenshot.
//
// Owns: change_phase_choose, change_phase_base, reset_from_history, save_history and save
// (components/src/module/_common/edit/entry/actions.rs).
// Consumers: state.ts, choose/state.ts. Cases: state.test.ts (save order and cadence).
import type { AssetId, ModuleId } from "../../../../contract/index";
import type { AsyncLoader } from "../../../../lib/async-loader";
import { unwrapJi } from "../../../../lib/crash";
import { postToJigEditor } from "../../../../lib/iframe";
import type { BodyExt } from "../../../../lib/module-body/body";
import { callScreenshotService } from "../../../../lib/screenshot";
import { error } from "../../../../ui/toasts/toasts";
import { keepTab } from "../kept-tab";
import { createAppBase, createBaseInitFromRawArgs, type AppBase } from "./base/state";
import { createChoose } from "./choose/state";
import type { GenericState } from "./state";
import type { BaseExt, BaseInitFromRawArgs } from "./strategy";

const STR_NOT_SAVED = "Your last change couldn’t be saved. Please check your connection. The next change will save it too.";

export function changePhaseChoose<RawData, Mode, Step, Base extends BaseExt<Step>>(state: GenericState<RawData, Mode, Step, Base>): void {
  state.phase.set({ kind: "Choose", choose: createChoose(state) });
}

export async function changePhaseBase<RawData, Mode, Step, Base extends BaseExt<Step>>(
  state: GenericState<RawData, Mode, Step, Base>,
  args: BaseInitFromRawArgs<RawData, Step>,
  run: <T>(promise: PromiseLike<T>) => Promise<T>,
): Promise<AppBase<RawData, Mode, Step, Base>> {
  const appBase = await run(createAppBase(state.strategy, args));
  state.phase.set({ kind: "Base", appBase });
  return appBase;
}

/** What undo and redo do after the save: the whole page is made again from the value they moved to. */
export function resetFromHistory<RawData, Mode, Step, Base extends BaseExt<Step>>(state: GenericState<RawData, Mode, Step, Base>): (raw: RawData) => void {
  return (raw) => {
    state.resetFromHistoryLoader.load(async (run) => {
      const asset = unwrapJi(state.asset);
      if (state.strategy.body.requiresChooseMode(raw)) {
        // Legacy behavior: components/src/module/_common/edit/entry/actions.rs:88-90 (PB-Q-shared-board-128): undo past the choice
        // of a mode shows the choose page again, and the empty body was saved.
        changePhaseChoose(state);
        return;
      }
      const { assetId, moduleId } = state.opts;
      const args = createBaseInitFromRawArgs(state.strategy.body, { assetId, moduleId, asset, raw, source: "History", history: unwrapJi(state.history) });
      const phase = state.phase.get();
      keepTab(phase.kind === "Base" ? phase.appBase.sidebar.tabKind() : undefined);
      await changePhaseBase(state, args, run);
    });
  };
}

/** What undo and redo leave as it is: the step the author is on and the steps that are done. */
export function keepSteps<RawData, Mode, Step>(body: BodyExt<RawData, Mode, Step>): (current: RawData, moved: RawData) => void {
  return (current, moved) => {
    const step = body.getEditorStateStep(current);
    if (step === undefined) return;
    body.setEditorStateStep(moved, step);
    body.setEditorStateStepsCompleted(moved, body.getEditorStateStepsCompleted(current) ?? []);
  };
}

export interface SaveTarget<RawData, Mode, Step> {
  readonly body: BodyExt<RawData, Mode, Step>;
  readonly screenshotLoader: AsyncLoader;
  readonly saveLoader: AsyncLoader;
  readonly assetId: AssetId;
  readonly moduleId: ModuleId;
  /** The last save did not reach the server, and the author knows. */
  hasFailed: boolean;
}

/** save_history: what the history calls for every value. */
export function saveHistory<RawData, Mode, Step>(skipForDebug: boolean, target: SaveTarget<RawData, Mode, Step>): (raw: RawData) => void {
  return (raw) => {
    if (!skipForDebug) save(raw, target);
  };
}

/**
 * Saves one value, then reports completion to the JIG editor and asks for a screenshot.
 * Legacy behavior: components/src/module/_common/edit/entry/actions.rs:150-162 (PB-Q-base-01): there is no debounce; a new
 * save drops the one before it, with its request, its message and its screenshot, and one replaced in the same tick is
 * never sent. Every save has the whole activity, so the last one is all that counts. The first that fails says so.
 */
export function save<RawData, Mode, Step>(raw: RawData, target: SaveTarget<RawData, Mode, Step>): void {
  const { body, screenshotLoader, saveLoader, assetId, moduleId } = target;
  saveLoader.load(async (run, client) => {
    const isComplete = body.isComplete(raw);
    const { ok } = await run(client.withAuth("module.Update", { module_id: moduleId }, { isComplete, index: null, body: body.asBody(raw), ...assetId }));
    if (!ok) {
      if (!target.hasFailed) error(STR_NOT_SAVED);
      target.hasFailed = true;
      return;
    }
    target.hasFailed = false;
    postToJigEditor({ Complete: [moduleId, isComplete] });
    if (isComplete) {
      // Only a module with the minimum content gets a screenshot.
      screenshotLoader.load(async (runScreenshot, _client, signal) => {
        await runScreenshot(callScreenshotService(assetId, moduleId, body.kind, "draft", signal));
      });
    }
  });
}
