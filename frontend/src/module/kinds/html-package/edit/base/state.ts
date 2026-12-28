// The state of a Custom Activity while it is edited: its package, the upload that may replace it, its source, and its
// instructions.
//
// Consumers: ../state.ts, ./main, ./sidebar. Cases: ../editor.test.tsx.
import type { AssetId, HtmlPackageContent, HtmlPackageRef, ModuleAssist, ModuleId } from "../../../../../contract/index";
import { createAsyncLoader } from "../../../../../lib/async-loader";
import { unwrapJi } from "../../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import type { BaseExt, BaseInitFromRawArgs } from "../../../../shell/edit/entry/strategy";
import type { HistoryState } from "../../../../shell/edit/history/state";
import type { RawData, Step } from "../../body";
import { createSource, type Source } from "./source";
import { createUpload, type Upload } from "./upload";

export interface Base extends BaseExt<Step> {
  readonly history: HistoryState<RawData>;
  readonly step: Pick<Mutable<Step>, "get" | "signal">;
  readonly instructions: Mutable<ModuleAssist>;
  /** What the module plays. */
  readonly package: Mutable<HtmlPackageRef | null>;
  readonly upload: Upload;
  /** Null until the API has answered, and where there can't be one. */
  readonly source: Pick<Mutable<Source | null>, "signal">;
}

interface Uploads {
  readonly upload: Upload;
  readonly source: Mutable<Source | null>;
  open: Mutable<HtmlPackageRef | null>;
}

/** Undo and redo make the base again over the same history. The upload goes on, and its answer is for the open base. */
const uploads = new WeakMap<HistoryState<RawData>, Uploads>();

function createUploads(history: HistoryState<RawData>, content: HtmlPackageContent, open: Mutable<HtmlPackageRef | null>): Uploads {
  const upload = createUpload(
    {
      create: (client, request) => client.withAuthStatus("html_package.Create", {}, request),
      check: async (client, id) => {
        const answer = await client.withAuthStatus("html_package.Check", { html_package_id: id });
        return { ...answer, now: answer.result.ok ? answer.result.value : undefined };
      },
      get: async (client, id) => {
        const answer = await client.withAuth("html_package.Get", { html_package_id: id });
        return answer.ok ? answer.value : undefined;
      },
      remember: (id) =>
        history.saveCurrentModify((data) => {
          if (data.content !== null) data.content.upload = id;
        }),
      onApproved: (approved) => {
        all.open.set(approved);
        history.pushModify((data) => {
          if (data.content === null) return;
          data.content.package = approved;
          data.content.upload = null;
        });
      },
      // A copy of a JIG has the upload of the person who made the original, which is nobody else's business.
      unknown: () => ({ kind: content.package === null ? "Lost" : "Idle" }),
    },
    content.upload,
  );
  const all: Uploads = { upload, source: createMutable<Source | null>(null), open };
  return all;
}

/** Only an activity in a JIG has a source. Without an answer, such as from an older API, the editor doesn't speak of it. */
function loadSource(all: Uploads, assetId: AssetId, moduleId: ModuleId): void {
  if (!("jigId" in assetId)) return;
  const { jigId } = assetId;
  const { upload, source } = all;
  const played = {
    get: () => upload.id.get() ?? all.open.get()?.id ?? null,
    signal: () => upload.id.signal() ?? all.open.signal()?.id ?? null,
  };
  createAsyncLoader().load(async (run, client) => {
    // Whatever is wrong, such as a login that is over, is no reason to leave the page for something optional.
    const { result } = await run(client.withAuthStatus("html_package.GetSource", { jig_id: jigId, module_id: moduleId }));
    if (result.ok) source.set(createSource(jigId, moduleId, played, result.value));
  });
}

export function createBase({ history, step, assetId, moduleId, raw }: BaseInitFromRawArgs<RawData, Step>): Base {
  const content = unwrapJi(raw.content);
  const played = createMutable(content.package);

  const before = uploads.get(history);
  if (before === undefined) {
    const all = createUploads(history, content, played);
    uploads.set(history, all);
    loadSource(all, assetId, moduleId);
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
  const { upload, source } = unwrapJi(uploads.get(history));

  return {
    history,
    step,
    instructions: createMutable(content.instructions),
    package: played,
    upload,
    source,

    // The settings and the preview are of the package.
    allowedStepChange: (_from, to) => to === "One" || played.get() !== null,
    canContinueNext: () => played.signal() !== null,
    continueNext: () => false,
    getAssetId: () => assetId,
    getModuleId: () => moduleId,
  };
}
