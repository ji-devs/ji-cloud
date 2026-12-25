// The requests of the image page: load, save, replace, delete, publish, and the start of an AI copy
// (admin/src/images/meta/actions.rs). Consumers: meta.tsx and the sections. Cases: meta.test.tsx.
import type { ImageUpdateRequest } from "../../../../contract/index";
import { expectJi } from "../../../../lib/crash";
import type { LoaderTask } from "../../../../lib/async-loader";
import { uploadImage } from "../../../../lib/image-upload";
import { goToUrl, routeToString } from "../../../../lib/routes";
import { IMAGE_TAGS, imageTagDisplayName, imageTagFromIndex } from "../../../../module/systems/image-search/tag";
import { hasId, isSessionList, whole } from "../../whole-answer";
import { logError, logInfo } from "../log";
import { treeFrom } from "./sections/tree-category";
import { createEditableImage, type EditableImage, type MetaState } from "./state";

const STR_AI_GIF = "This image can't be edited with AI (animated GIFs can't be).";
const STR_AI_FAILED = "Couldn't start editing a copy. Try again.";

const NO_CHANGE: ImageUpdateRequest = {
  name: null,
  description: null,
  is_premium: null,
  styles: null,
  age_ranges: null,
  affiliations: null,
  categories: null,
  tags: null,
};

export function loadInitial(state: MetaState): void {
  state.loader.load(async (run, client) => {
    // One after the other, and all four also when one fails.
    const image = await run(client.withAuth("image.Get", { image_id: state.id }));
    const categories = await run(client.withAuth("category.Get", {}, { ids: "", scope: "Descendants" }));
    const metadata = await run(client.noAuth("meta.Get", {}));
    const tags = await run(client.withAuth("image.tag.List", {}));
    // Legacy behavior: the page stays empty, without a message (meta/actions.rs:77-79, PB-Q-admin-media-13).
    if (!image.ok || !categories.ok || !metadata.ok || !tags.ok) {
      logError("error loading initial data!");
      return;
    }
    // Legacy behavior: a tag that only one side has is a crash (meta/actions.rs:58-70, PB-Q-admin-media-14).
    const known = tags.value.image_tags;
    for (const tag of known) expectJi(imageTagFromIndex(tag.index), `Image tag ${tag.display_name} was in DB but not Rust!`);
    for (const tag of IMAGE_TAGS) expectJi(known.find(({ index }) => index === tag), `Image tag ${imageTagDisplayName(tag)} was in Rust but not Db!`);
    state.loaded.set({ image: createEditableImage(image.value.metadata), categories: categories.value.categories.map(treeFrom), metadata: metadata.value });
  });
}

/**
 * Sends the named values. Legacy behavior: a failure is one line in the console, and the page keeps showing the new value
 * (meta/actions.rs:93-96, PB-Q-admin-media-15).
 */
export function save(state: MetaState, change: Partial<ImageUpdateRequest>): void {
  state.loader.load(async (run, client) => {
    const answer = await run(client.withAuth("image.UpdateMetadata", { image_id: state.id }, { ...NO_CHANGE, ...change }));
    if (!answer.ok) logError("couldn't save!");
  });
}

export function replaceFile(state: MetaState, image: EditableImage, file: File): void {
  state.loader.load(async (run, client) => {
    const isGif = file.type === "image/gif";
    // Legacy behavior: nothing on the page says why nothing happens (meta/actions.rs:103-106, PB-Q-admin-media-23).
    if (isGif && image.original.size !== "Sticker") {
      logError("GIF uploads are only supported for sticker images");
      return;
    }
    const uploaded = await run(uploadImage(state.id, "Global", file, null, client));
    if (uploaded.ok) {
      image.kind.set(isGif ? "gif" : "png");
      image.id.update((id) => id);
    } else if (uploaded.error === "Aborted") {
      logInfo("aborted!");
    } else {
      logError(`got error! ${uploaded.error}`);
    }
  });
}

export function togglePremium(state: MetaState, image: EditableImage, isPremium: boolean): void {
  image.isPremium.setNeq(isPremium);
  save(state, { is_premium: isPremium });
}

export function changeName(state: MetaState, image: EditableImage, name: string): void {
  image.name.setNeq(name);
  save(state, { name });
}

export function changeDescription(state: MetaState, image: EditableImage, description: string): void {
  image.description.setNeq(description);
  save(state, { description });
}

/** Legacy behavior: a failure logs the text of a failed save (meta/actions.rs:176-178, PB-Q-admin-media-16). */
export function deleteImage(state: MetaState): void {
  state.loader.load(async (run, client) => {
    const answer = await run(client.withAuth("image.Delete", { image_id: state.id }));
    if (answer.ok) goToUrl(routeToString({ Admin: { ImageSearch: null } }));
    else logError("couldn't save!");
  });
}

export function publish(state: MetaState): void {
  save(state, { publish_at: { In: { secs: 0, nanos: 0 } } });
}

/** Always starts a new session, then opens the workspace. */
export function startAiSession(state: MetaState): void {
  state.loader.load(async (run, client) => {
    const { result: created, status } = await run(client.withAuthStatus("image.ai_edit.CreateSession", { image_id: state.id }));
    const result = whole(created, hasId);
    if (result.ok) {
      state.sessionId.set(result.value.id);
      state.section.set("ai-edit");
      return;
    }
    logError(`couldn't start an AI-edit session (${status})`);
    window.alert(status === 400 ? STR_AI_GIF : STR_AI_FAILED);
  });
}

/**
 * The copies of this image, and with them whether the feature is there: 501 (not configured) and 404 (an older API) hide
 * it, and so does any other failure, which also logs.
 */
export const loadAiCopies = (state: MetaState): LoaderTask => async (run, client) => {
  const { result: sent, status } = await run(client.withAuthStatus("image.ai_edit.ListSessions", {}, { sourceImageId: state.id }));
  const result = whole(sent, isSessionList);
  if (!result.ok && status !== 501 && status !== 404) logError(`the AI-edit probe failed (${status})`);
  state.aiAvailable.setNeq(result.ok);
  state.aiCopies.set(result.ok ? result.value : null);
};
