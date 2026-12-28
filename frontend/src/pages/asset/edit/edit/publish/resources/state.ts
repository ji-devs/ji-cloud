// Adding and deleting the additional resources of an asset
// (frontend/apps/crates/entry/asset/edit/src/edit/publish/pre_publish/{add_additional_resource,additional_resource}).
//
// Owns: which popup of the add button is open, and the requests. They have endpoints of their own, so the draft's save
// does not carry the resources. Consumers: resources.tsx, add-file.tsx, add-link.tsx.
// Cases: resources.test.tsx.
import type { AdditionalResource, Client, ResourceContent, ResourceTypeId, Result } from "../../../../../../contract/index";
import type { AsyncLoader, Run } from "../../../../../../lib/async-loader";
import { uploadAudio } from "../../../../../../lib/audio-upload";
import { unwrapJi } from "../../../../../../lib/crash";
import { editableAssetId } from "../../../../../../lib/editable-asset/index";
import { uploadUserImage } from "../../../../../../lib/image-upload";
import type { UploadFailure } from "../../../../../../lib/media-upload";
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import { uploadPdf } from "../../../../../../lib/pdf-upload";
import { error, toastOnErr } from "../../../../../../ui/toasts/toasts";
import type { PublishForm } from "../state";

const STR_UPLOAD_FAILED = "The file could not be uploaded. Please try again.";
const MIME_START_IMAGE = "image/";
const MIME_START_AUDIO = "audio/";
const MIME_PDF = "application/pdf";

export type AddPopup = "main" | "file" | "link";

export interface AddResourceState {
  readonly form: PublishForm;
  readonly activePopup: Mutable<AddPopup | null>;
  readonly loader: AsyncLoader;
}

export function createAddResource(form: PublishForm): AddResourceState {
  return { form, activePopup: createMutable<AddPopup | null>(null), loader: form.editor.deps.createLoader() };
}

/** save_additional_resource */
async function saveResource({ form }: AddResourceState, run: Run, client: Client, resource: Omit<AdditionalResource, "id"> & ResourceContent): Promise<void> {
  const answer = toastOnErr(await run(client.withAuth("additional_resource.Create", {}, { ...editableAssetId(form.asset), ...resource })));
  if (!answer.ok) return;
  const { id } = answer.value;
  form.asset.additionalResources.update((resources) => [...resources, { id, ...resource }]);
}

function uploaded<T>(result: Result<T, UploadFailure>, content: (id: T) => ResourceContent): ResourceContent | undefined {
  if (result.ok) return content(result.value);
  // A file that is too large has been told already.
  if (result.error === "Other") error(STR_UPLOAD_FAILED);
  return undefined;
}

/** undefined after a failed upload, which has been told. */
async function uploadFile(file: File, client: Client): Promise<ResourceContent | undefined> {
  if (file.type === MIME_PDF) return uploaded(await uploadPdf(file, null, client), (pdfId) => ({ pdfId }));
  if (file.type.startsWith(MIME_START_IMAGE)) return uploaded(await uploadUserImage("Sticker", file, null, client), (imageId) => ({ imageId }));
  if (file.type.startsWith(MIME_START_AUDIO)) return uploaded(await uploadAudio(file, null, client), (audioId) => ({ audioId }));
  return unwrapJi<ResourceContent>(undefined);
}

/** AddFile::save */
export function saveFile(state: AddResourceState, chosen: File | undefined, type: ResourceTypeId | undefined): void {
  state.activePopup.set(null);
  const file = unwrapJi(chosen);
  const resourceTypeId = unwrapJi(type);
  state.loader.load(async (run, client) => {
    const content = await run(uploadFile(file, client));
    if (content === undefined) return;
    await saveResource(state, run, client, { displayName: file.name, resourceTypeId, ...content });
  });
}

/** AddLink::save: the address is the resource's name too. */
export function saveLink(state: AddResourceState, chosen: string | undefined, type: ResourceTypeId | undefined): void {
  state.activePopup.set(null);
  const link = unwrapJi(chosen);
  const resourceTypeId = unwrapJi(type);
  state.loader.load((run, client) => saveResource(state, run, client, { displayName: link, resourceTypeId, link }));
}

/** AdditionalResourceComponent::delete */
export function deleteResource({ asset }: PublishForm, loader: AsyncLoader, { id }: AdditionalResource): void {
  loader.load(async (run, client) => {
    const answer = toastOnErr(await run(client.withAuth("additional_resource.Delete", { additional_resource_id: id }, editableAssetId(asset))));
    if (!answer.ok) return;
    const resources = asset.additionalResources.get();
    unwrapJi(resources.find((resource) => resource.id === id));
    asset.additionalResources.set(resources.filter((resource) => resource.id !== id));
  });
}
