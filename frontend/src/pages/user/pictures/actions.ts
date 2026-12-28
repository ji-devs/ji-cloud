// Listing, adding and deleting the user's own pictures. Cases: pictures.test.tsx.
import type { UserImage, UserImageListQuery } from "../../../contract/index";
import { api } from "../../../lib/api";
import { handleCrash } from "../../../lib/crash";
import { isMaybeImage, uploadUserImage } from "../../../lib/image-upload";
import { askLimit, BYTES_IN_MB } from "../../../lib/limits";
import { createMutable } from "../../../lib/mutable";
import { error as toastError, fetchErrorMessage, success } from "../../../ui/toasts/toasts";
import type { OpenPicture, PictureUses, PicturesState } from "./state";

export const STR_NO_NAME = "Picture without a name";
const STR_FAILED = (name: string): string => `We couldn’t add “${name}”. Check that it’s a JPG, PNG or GIF that opens on your computer, and try again.`;
const STR_TOO_LARGE = (name: string, mb: number): string => `“${name}” is too large. A picture can have up to ${mb} MB.`;
const STR_ADDED = (count: number): string => (count === 1 ? "Your picture is added." : `Your ${count} pictures are added.`);
const STR_DELETED = "The picture is deleted.";
const STR_IN_USE = "This picture is used now, so it can’t be deleted.";

const shown = (state: PicturesState): readonly UserImage[] => {
  const pictures = state.pictures.get();
  return pictures === null || pictures === "Failed" ? [] : pictures;
};

/** The first pictures of the search. */
export function loadPictures(state: PicturesState): void {
  load(state, []);
}

export function loadMore(state: PicturesState): void {
  load(state, shown(state));
}

function load(state: PicturesState, before: readonly UserImage[]): void {
  state.loader.load(async (run, client) => {
    const query: UserImageListQuery = {};
    const q = state.query.get().trim();
    const after = before.at(-1)?.id;
    if (q !== "") query.q = q;
    if (after !== undefined) query.after = after;
    const answer = await run(client.withAuth("image.user.List", {}, query));
    if (answer.ok) {
      state.pictures.set([...before, ...answer.value.images.map(({ metadata }) => metadata)]);
      state.hasMore.set(answer.value.has_more);
    } else if (shown(state).length === 0) state.pictures.set("Failed");
    else toastError(fetchErrorMessage(answer.error));
  });
}

/** One after another, so that many large files don't get in each other's way. */
export async function addPictures(state: PicturesState, files: readonly File[]): Promise<void> {
  if (state.upload.get() !== null) return;
  // The API refuses them too, but this says which of the files is too large.
  const most = await askLimit("pictureMb");
  const images = files.filter((file) => isMaybeImage(file) && file.size <= most * BYTES_IN_MB);
  for (const file of files) if (!images.includes(file)) toastError(isMaybeImage(file) ? STR_TOO_LARGE(file.name, most) : STR_FAILED(file.name));
  let added = 0;
  for (const [done, file] of images.entries()) {
    state.upload.set({ done, total: images.length });
    const uploaded = await uploadUserImage("Sticker", file, null);
    if (uploaded.ok) added += 1;
    else if (uploaded.error === "Other") toastError(STR_FAILED(file.name));
  }
  state.upload.set(null);
  if (added === 0) return;
  success(STR_ADDED(added));
  state.query.set("");
  loadPictures(state);
}

export function openPicture(state: PicturesState, picture: UserImage, button: HTMLElement): void {
  const open: OpenPicture = { picture, uses: createMutable<PictureUses>(null), isDeleting: createMutable(false), button };
  state.open.set(open);
  loadUses(state, open);
}

export function loadUses(state: PicturesState, open: OpenPicture): void {
  open.uses.set(null);
  state.usesLoader.load(async (run, client) => {
    const answer = await run(client.withAuth("image.user.Uses", { image_id: open.picture.id }));
    open.uses.set(answer.ok ? answer.value : "Failed");
  });
}

export function closePicture(state: PicturesState): void {
  state.usesLoader.cancel();
  state.open.set(null);
}

/** Only one that isn't used; the server looks again. */
export function deletePicture(state: PicturesState, open: OpenPicture): void {
  if (open.isDeleting.get()) return;
  open.isDeleting.set(true);
  const { id } = open.picture;
  const send = async (): Promise<void> => {
    const { result: answer, status } = await api.withAuthStatus("image.user.Delete", { image_id: id });
    open.isDeleting.set(false);
    if (answer.ok) {
      const item = open.button.closest("li");
      const neighbor = (item?.nextElementSibling ?? item?.previousElementSibling)?.querySelector("button");
      state.pictures.set(shown(state).filter((picture) => picture.id !== id));
      if (state.open.get() === open) {
        closePicture(state);
        // Once the dialog is gone, which keeps the focus from the page
        setTimeout(() => neighbor?.focus());
      }
      success(STR_DELETED);
    } else if (status === 409) {
      toastError(STR_IN_USE);
      loadUses(state, open);
    } else toastError(fetchErrorMessage(answer.error));
  };
  void send().then(undefined, handleCrash);
}
