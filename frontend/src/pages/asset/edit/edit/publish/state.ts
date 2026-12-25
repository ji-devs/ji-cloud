// The state of the publish form (frontend/apps/crates/entry/asset/edit/src/edit/publish/pre_publish/state.rs).
//
// Owns: what the form needs beside the asset's record, which it shares with the editor. Consumers: actions.ts and the
// parts of the form. Cases: publish.test.tsx.
import type { AgeRange, Asset, Category, CategoryId, ResourceType } from "../../../../../contract/index";
import type { AsyncLoader } from "../../../../../lib/async-loader";
import type { EditableAsset } from "../../../../../lib/editable-asset/index";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import type { AssetEditState } from "../state";

const STR_ASSET_TYPE: Readonly<Record<EditableAsset["kind"], string>> = {
  jig: "JIG",
  resource: "Resource",
  playlist: "Playlist",
  course: "Course",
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
  /** "JIG", "Resource", "Playlist", "Course". */
  readonly assetName: string;
  /** The saves of the draft and the publication: a new one replaces the one that runs. */
  readonly loader: AsyncLoader;
  readonly submissionTried: Mutable<boolean>;
  readonly showMissingInfo: Mutable<boolean>;
  readonly showPublicPopup: Mutable<boolean>;
  /** False once the user has left the form, which a running publication survives. */
  readonly isShown: Mutable<boolean>;
  /**
   * An Assess & Review JIG, whose fields the AI build has filled in.
   * Legacy behavior: decided once, so its marks stay after the user has changed the texts
   * (frontend/apps/crates/entry/asset/edit/src/edit/publish/pre_publish/dom/mod.rs:88,202,232, PB-Q-assess-review-21).
   */
  readonly isAssessReview: boolean;
  readonly onPublished: (asset: Asset) => void;
}

export function isAssessReview(asset: EditableAsset): boolean {
  return asset.kind === "jig" && asset.assessReview.get() !== null;
}

export function createPublishForm(editor: AssetEditState, data: PublishData, onPublished: (asset: Asset) => void): PublishForm {
  const { asset } = editor;
  return {
    ...data,
    editor,
    asset,
    assetName: STR_ASSET_TYPE[asset.kind],
    loader: editor.deps.createLoader(),
    submissionTried: createMutable(false),
    showMissingInfo: createMutable(false),
    showPublicPopup: createMutable(false),
    isShown: createMutable(true),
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
