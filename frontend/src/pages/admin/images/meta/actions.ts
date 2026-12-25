// The requests of the image page: load, save, replace, delete, publish, and the start of an AI copy
// (admin/src/images/meta/actions.rs). Consumers: meta.tsx and the sections. Cases: meta.test.tsx.
import type { LoaderTask } from "../../../../lib/async-loader";
import { uploadImage } from "../../../../lib/image-upload";
import { goToUrl, routeToString } from "../../../../lib/routes";
import type { Mutable } from "../../../../lib/mutable";
import { error, success, toastOnErr } from "../../../../ui/toasts/toasts";
import { hasId, isSessionList, whole } from "../../whole-answer";
import { logError } from "../log";
import { saveImageOrTell, type ImageChange } from "../save-image";
import { treeFrom } from "./sections/tree-category";
import { createEditableImage, toggleIn, type EditableImage, type MetaState, type Section } from "./state";

const STR_AI_GIF = "This image can't be edited with AI (animated GIFs can't be).";
const STR_AI_FAILED = "Couldn't start editing a copy. Try again.";

const STR_GIF_CANVAS = "Only a sticker can be replaced by a GIF.";
const STR_NOT_REPLACED = "The picture couldn’t be replaced. Please try again.";
const STR_PUBLISHED = "Published";

export function loadInitial(state: MetaState): void {
  state.loader.load(async (run, client) => {
    state.failure.setNeq(null);
    const { result: image, status } = await run(client.withAuthStatus("image.Get", { image_id: state.id }));
    if (status === 404) {
      state.failure.setNeq("missing");
      return;
    }
    const categories = await run(client.withAuth("category.Get", {}, { ids: "", scope: "Descendants" }));
    const metadata = await run(client.noAuth("meta.Get", {}));
    const tags = await run(client.withAuth("image.tag.List", {}));
    if (!image.ok || !categories.ok || !metadata.ok || !tags.ok) {
      state.failure.setNeq("failed");
      return;
    }
    state.loaded.set({ image: createEditableImage(image.value.metadata), categories: categories.value.categories.map(treeFrom), metadata: metadata.value, tags: tags.value.image_tags });
  });
}

/** Saves the named values. When that fails, `takeBack` shows again what the server has. */
export function save(state: MetaState, change: ImageChange, takeBack: () => void): void {
  state.tasks.run(async (client) => {
    if (await saveImageOrTell(client, state.id, change)) state.saves.update((count) => count + 1);
    else takeBack();
  });
}

export function replaceFile(state: MetaState, image: EditableImage, file: File): void {
  const isGif = file.type === "image/gif";
  if (isGif && image.original.size !== "Sticker") {
    error(STR_GIF_CANVAS);
    return;
  }
  state.tasks.run(async (client) => {
    const uploaded = await uploadImage(state.id, "Global", file, null, client);
    if (uploaded.ok) {
      image.kind.set(isGif ? "gif" : "png");
      image.id.update((id) => id);
    } else if (uploaded.error !== "TooLarge") {
      // Too large has said so already.
      error(STR_NOT_REPLACED);
    }
  });
}

export function togglePremium(state: MetaState, image: EditableImage, isPremium: boolean): void {
  image.isPremium.setNeq(isPremium);
  save(state, { is_premium: isPremium }, () => image.isPremium.set(!isPremium));
}

/** A text that could not be saved stays in its field, so that it isn't lost. */
export function changeName(state: MetaState, image: EditableImage, name: string): void {
  image.name.setNeq(name);
  save(state, { name }, () => undefined);
}

export function changeDescription(state: MetaState, image: EditableImage, description: string): void {
  image.description.setNeq(description);
  save(state, { description }, () => undefined);
}

/** Puts an id into a list of the image or takes it out, and saves the list. */
export function toggleListed<T>(state: MetaState, ids: Mutable<ReadonlySet<T>>, id: T, isIn: boolean, changeOf: (list: T[]) => ImageChange): void {
  save(state, changeOf(toggleIn(ids, id, isIn)), () => toggleIn(ids, id, !isIn));
}

export function deleteImage(state: MetaState): void {
  state.tasks.run(async (client) => {
    if (toastOnErr(await client.withAuth("image.Delete", { image_id: state.id })).ok) goToUrl(routeToString({ Admin: { ImageSearch: null } }));
  });
}

export function publish(state: MetaState): void {
  state.tasks.run(async (client) => {
    if (!(await saveImageOrTell(client, state.id, { publish_at: { In: { secs: 0, nanos: 0 } } }))) return;
    state.saves.update((count) => count + 1);
    success(STR_PUBLISHED);
  });
}

/** Shows a section. Leaving the workspace of a copy keeps the copy; the summary lists it. */
export function goToSection(state: MetaState, section: Section): void {
  if (section === state.section.get()) return;
  state.sessionId.set(null);
  state.section.set(section);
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
