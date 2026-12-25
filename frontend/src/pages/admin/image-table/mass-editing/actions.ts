// "Apply": adds the ticked entries to all chosen images, or takes them away, and saves each image. Consumer:
// mass-editing.tsx. Cases: ../image-table.test.tsx.
import type { ImageId } from "../../../../contract/index";
import type { Mutable } from "../../../../lib/mutable";
import { error, success } from "../../../../ui/toasts/toasts";
import { saveImage } from "../../images/save-image";
import type { EditableImage } from "../editable-image";
import { selectedImages, type MassEditingState } from "./state";

const strSaved = (count: number): string => `${count} image${count === 1 ? "" : "s"} saved.`;
const strNotSaved = (failed: number, all: number): string => `${failed} of ${all} images couldn’t be saved. They are still ticked, so you can try again.`;

/** What `ids` becomes; undefined when nothing was ticked for it. */
function changed<T>(ids: Mutable<ReadonlySet<T>>, by: Mutable<ReadonlySet<T>>, isAdded: boolean): ReadonlySet<T> | undefined {
  if (by.get().size === 0) return undefined;
  const after = new Set(ids.get());
  for (const id of by.get()) {
    if (isAdded) after.add(id);
    else after.delete(id);
  }
  return after;
}

const listOf = <T>(ids: ReadonlySet<T> | undefined): T[] | null => (ids === undefined ? null : [...ids]);

/** The row shows its change once the server has it. The images that failed stay chosen. */
export function saveChanges(state: MassEditingState): void {
  const { table } = state;
  if (state.isSaving.get()) return;
  state.isSaving.set(true);
  const images = selectedImages(table);
  const isAdded = state.mode.get() === "add";
  table.tasks.run(async (client) => {
    const save = async (image: EditableImage): Promise<ImageId | null> => {
      const styles = changed(image.styles, state.styles, isAdded);
      const tags = changed(image.tags, state.tags, isAdded);
      const ageRanges = changed(image.ageRanges, state.ageRanges, isAdded);
      const affiliations = changed(image.affiliations, state.affiliations, isAdded);
      const change = { styles: listOf(styles), tags: listOf(tags), age_ranges: listOf(ageRanges), affiliations: listOf(affiliations) };
      if (!(await saveImage(client, image.id, change))) return null;
      if (styles !== undefined) image.styles.set(styles);
      if (tags !== undefined) image.tags.set(tags);
      if (ageRanges !== undefined) image.ageRanges.set(ageRanges);
      if (affiliations !== undefined) image.affiliations.set(affiliations);
      return image.id;
    };
    const saved = new Set(await Promise.all(images.map(save)));
    table.selected.update((selected) => new Set([...selected].filter((id) => !saved.has(id))));
    const failed = images.filter(({ id }) => !saved.has(id)).length;
    if (failed > 0) error(strNotSaved(failed, images.length));
    else success(strSaved(images.length));
    table.massEditing.set(false);
  });
}
