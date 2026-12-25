// Lists, pages, ticks and saves of the image table. Consumer: image-table.tsx. Cases: image-table.test.tsx.
import type { ImageId } from "../../../contract/index";
import type { LoaderTask } from "../../../lib/async-loader";
import { unwrapJi } from "../../../lib/crash";
import { saveImageOrTell } from "../images/save-image";
import { createEditableImage, type EditableImage } from "./editable-image";
import { clearSelected, type ImageTableState } from "./state";

const loadImages = (state: ImageTableState): LoaderTask => async (run, client) => {
  const page = state.activePage.get();
  const answer = state.query === null
    ? await run(client.withAuth("image.Browse", {}, { page }))
    : await run(client.withAuth("image.Search", {}, { q: state.query, page }));
  state.isFailed.setNeq(!answer.ok);
  if (!answer.ok) {
    // The rows of another page or search do not belong to this one.
    state.images.set([]);
    return;
  }
  state.images.set(answer.value.images.map(({ metadata }) => createEditableImage(metadata)));
  state.totalPages.setNeq(answer.value.pages);
};

export const loadData = (state: ImageTableState): void => state.loader.load(loadImages(state));

export function searchImages(state: ImageTableState, query: string): void {
  clearSelected(state);
  state.query = query === "" ? null : query;
  state.activePage.set(0);
  loadData(state);
}

export function goToPage(state: ImageTableState, page: number): void {
  clearSelected(state);
  state.loader.load(async (...task) => {
    state.activePage.set(page);
    await loadImages(state)(...task);
  });
}

/** The box in the head of the table: ticks every row, or none when all are ticked. */
export function toggleAll(state: ImageTableState): void {
  const images = state.images.get();
  state.selected.update((selected) => (selected.size < images.length ? new Set([...selected, ...images.map(({ id }) => id)]) : new Set()));
}

/** With shift also the rows between this one and the nearest one above, or else below, that already is as this one now is. */
export function toggleRow(state: ImageTableState, id: ImageId, isShift: boolean): void {
  const selected = state.selected.update((before) => {
    const after = new Set(before);
    if (!after.delete(id)) after.add(id);
    return after;
  });
  if (isShift && selected.size > 0) state.selected.set(withBetween(state.images.get(), selected, id));
}

function withBetween(images: readonly EditableImage[], selected: ReadonlySet<ImageId>, id: ImageId): ReadonlySet<ImageId> {
  const at = images.findIndex((image) => image.id === id);
  unwrapJi(at === -1 ? null : at);
  const isOn = selected.has(id);
  const isAlike = (image: EditableImage): boolean => selected.has(image.id) === isOn;
  const previous = images.slice(0, at).findLastIndex(isAlike);
  const next = images.findIndex((image, index) => index > at && isAlike(image));
  const between = previous !== -1 ? images.slice(previous + 1, at) : next !== -1 ? images.slice(at + 1, next) : [];
  const after = new Set(selected);
  for (const image of between) {
    if (isOn) after.add(image.id);
    else after.delete(image.id);
  }
  return after;
}

/** Once the field is left. A text that could not be saved stays in it, so that it isn't lost. */
export function changeDescription(state: ImageTableState, image: EditableImage, description: string): void {
  image.description.set(description);
  state.tasks.run(async (client) => { await saveImageOrTell(client, image.id, { description }); });
}

export function changePremium(state: ImageTableState, image: EditableImage, isPremium: boolean): void {
  image.isPremium.set(isPremium);
  state.tasks.run(async (client) => {
    if (!(await saveImageOrTell(client, image.id, { is_premium: isPremium }))) image.isPremium.set(!isPremium);
  });
}
