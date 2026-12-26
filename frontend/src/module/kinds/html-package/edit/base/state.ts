// The state of a Custom Activity while it is edited: its package, the upload that may replace it, and its instructions.
//
// Consumers: ../state.ts, ./main, ./sidebar. Cases: ../editor.test.tsx.
import type { HtmlPackageRef, ModuleAssist } from "../../../../../contract/index";
import { unwrapJi } from "../../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import type { BaseExt, BaseInitFromRawArgs } from "../../../../shell/edit/entry/strategy";
import type { HistoryState } from "../../../../shell/edit/history/state";
import type { RawData, Step } from "../../body";
import { createUpload, type Upload } from "./upload";

export interface Base extends BaseExt<Step> {
  readonly history: HistoryState<RawData>;
  readonly step: Pick<Mutable<Step>, "get" | "signal">;
  readonly instructions: Mutable<ModuleAssist>;
  /** What the module plays. */
  readonly package: Mutable<HtmlPackageRef | null>;
  readonly upload: Upload;
}

/** Undo and redo make the base again over the same history. The upload goes on, and its answer is for the open base. */
const uploads = new WeakMap<HistoryState<RawData>, { readonly upload: Upload; open: Mutable<HtmlPackageRef | null> }>();

export function createBase({ history, step, assetId, moduleId, raw }: BaseInitFromRawArgs<RawData, Step>): Base {
  const content = unwrapJi(raw.content);
  const played = createMutable(content.package);

  const approved = (approvedPackage: HtmlPackageRef): void => {
    uploads.get(history)?.open.set(approvedPackage);
    history.pushModify((data) => {
      if (data.content === null) return;
      data.content.package = approvedPackage;
      data.content.upload = null;
    });
  };
  const before = uploads.get(history);
  if (before === undefined) {
    uploads.set(history, { upload: createUpload(history, content, approved), open: played });
  } else {
    before.open = played;
    // An older entry of the history has an older upload.
    const id = before.upload.id.get();
    if (content.upload !== id) {
      history.saveCurrentModify((data) => {
        if (data.content !== null) data.content.upload = id;
      });
    }
  }
  const upload = before?.upload ?? unwrapJi(uploads.get(history)).upload;

  return {
    history,
    step,
    instructions: createMutable(content.instructions),
    package: played,
    upload,

    // The settings and the preview are of the package.
    allowedStepChange: (_from, to) => to === "One" || played.get() !== null,
    canContinueNext: () => played.signal() !== null,
    continueNext: () => false,
    getAssetId: () => assetId,
    getModuleId: () => moduleId,
  };
}
