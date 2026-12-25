// "Apply": adds the ticked entries to all chosen images, or takes them away, and saves each image
// (admin/src/image_table/mass_editing/actions.rs). Consumer: mass-editing.tsx. Cases: ../image-table.test.tsx.
import { api } from "../../../../lib/api";
import type { Mutable } from "../../../../lib/mutable";
import { saveImage } from "../editable-image";
import { clearSelected } from "../state";
import { selectedImages, type MassEditingState } from "./state";

function change<T>(ids: Mutable<ReadonlySet<T>>, by: Mutable<ReadonlySet<T>>, isAdded: boolean): void {
  ids.update((before) => {
    const after = new Set(before);
    for (const id of by.get()) {
      if (isAdded) after.add(id);
      else after.delete(id);
    }
    return after;
  });
}

/**
 * Legacy behavior: the rows change before the saves and stay so when one fails (mass_editing/actions.rs:18-27,
 * PB-Q-admin-media-32), and "Apply" works again while they run (PB-Q-admin-media-45).
 */
export async function saveChanges(state: MassEditingState): Promise<void> {
  const { table } = state;
  const images = selectedImages(table);
  const isAdded = state.mode.get() === "add";
  for (const image of images) {
    change(image.styles, state.styles, isAdded);
    change(image.tags, state.tags, isAdded);
    change(image.ageRanges, state.ageRanges, isAdded);
    change(image.affiliations, state.affiliations, isAdded);
  }
  await Promise.all(images.map((image) => saveImage(api, image)));
  table.massEditing.set(false);
  clearSelected(table);
}
