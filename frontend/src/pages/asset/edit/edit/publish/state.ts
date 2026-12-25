// The state of the publish form (frontend/apps/crates/entry/asset/edit/src/edit/publish/pre_publish/state.rs).
//
// Owns: what the form needs beside the asset's record, which it shares with the editor. Consumers: actions.ts and the
// parts of the form. Cases: publish.test.tsx.
import type { AgeRange, Asset, Category, CategoryId, Client, ResourceType } from "../../../../../contract/index";
import type { Run } from "../../../../../lib/async-loader";
import type { EditableAsset } from "../../../../../lib/editable-asset/index";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import { toastOnErr } from "../../../../../ui/toasts/toasts";
import { createLatestSaver, createQueue, type Queue } from "../requests";
import type { AssetEditState } from "../state";

/** Inside a sentence. */
export const STR_ASSET_TYPE: Readonly<Record<EditableAsset["kind"], string>> = {
  jig: "JIG",
  resource: "resource",
  playlist: "playlist",
  course: "course",
};

/** The answers of the two requests the form waits for. */
export interface PublishData {
  readonly categories: readonly Category[];
  /** "Parent/Child" for each category. */
  readonly categoryLabels: ReadonlyMap<CategoryId, string>;
  readonly ages: readonly AgeRange[];
  readonly resourceTypes: readonly ResourceType[];
}

export interface PublishForm extends PublishData {
  readonly editor: AssetEditState;
  readonly asset: EditableAsset;
  /** "JIG", "resource", "playlist", "course". */
  readonly assetName: string;
  /** The saves of the draft and the publication, one after the other. */
  readonly loader: Queue;
  /** Saves the draft as it is now. */
  readonly saveDraft: () => void;
  readonly submissionTried: Mutable<boolean>;
  /** The message at the button. */
  readonly missingInfo: Mutable<string | null>;
  /**
   * An Assess & Review JIG, whose fields the AI build has filled in.
   * Legacy behavior: decided once, so its marks stay after the user has changed the texts
   * (frontend/apps/crates/entry/asset/edit/src/edit/publish/pre_publish/dom/mod.rs:88,202,232, PB-Q-assess-review-21).
   */
  readonly isAssessReview: boolean;
  readonly onPublished: (asset: Asset) => void;
}

/** save_async: the whole draft. Whether it was saved; a failure has been told. */
export async function saveNow(asset: EditableAsset, run: Run, client: Client): Promise<boolean> {
  const send = () => {
    switch (asset.kind) {
      case "jig":
        return client.withAuth("jig.UpdateDraftData", { jig_id: asset.id }, asset.toUpdateRequest());
      case "resource":
        return client.withAuth("resource.UpdateDraftData", { resource_id: asset.id }, asset.toUpdateRequest());
      case "playlist":
        return client.withAuth("playlist.UpdateDraftData", { playlist_id: asset.id }, asset.toUpdateRequest());
      case "course":
        return client.withAuth("course.UpdateDraftData", { course_id: asset.id }, asset.toUpdateRequest());
    }
  };
  return toastOnErr(await run(send())).ok;
}

export function isAssessReview(asset: EditableAsset): boolean {
  return asset.kind === "jig" && asset.assessReview.get() !== null;
}

export function createPublishForm(editor: AssetEditState, data: PublishData, onPublished: (asset: Asset) => void): PublishForm {
  const { asset } = editor;
  const loader = createQueue(editor.deps.createLoader);
  return {
    ...data,
    editor,
    asset,
    assetName: STR_ASSET_TYPE[asset.kind],
    loader,
    saveDraft: createLatestSaver(loader, async (run, client) => void (await saveNow(asset, run, client))),
    submissionTried: createMutable(false),
    missingInfo: createMutable<string | null>(null),
    isAssessReview: isAssessReview(asset),
    onPublished,
  };
}

/** prefilled_tag: the grey tag beside the label of a field that the AI build has filled in. */
export function prefilledTag(form: PublishForm, tag: string): string {
  return form.isAssessReview ? tag : "";
}

export const STR_TAG_FROM_BRIEF = "from your brief";
export const STR_TAG_WRITTEN_BY_AI = "written by AI · edit";
