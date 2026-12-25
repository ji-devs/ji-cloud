// What the mass edit dialog has ticked, and how many of the chosen images have each entry
// (admin/src/image_table/mass_editing/state.rs). Consumers: mass-editing.tsx, actions.ts. Cases: ../image-table.test.tsx.
import type { AffiliationId, AgeRangeId, ImageStyleId } from "../../../../contract/index";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import type { EditableImage } from "../editable-image";
import type { ImageTableState } from "../state";

const STR_NONE = "(None)";
const STR_ALL = "(All)";

export interface MassEditingState {
  readonly table: ImageTableState;
  readonly mode: Mutable<"add" | "remove">;
  readonly isSaving: Mutable<boolean>;
  readonly styles: Mutable<ReadonlySet<ImageStyleId>>;
  readonly tags: Mutable<ReadonlySet<number>>;
  readonly ageRanges: Mutable<ReadonlySet<AgeRangeId>>;
  readonly affiliations: Mutable<ReadonlySet<AffiliationId>>;
}

export function createMassEditingState(table: ImageTableState): MassEditingState {
  return {
    table,
    mode: createMutable<"add" | "remove">("add"),
    isSaving: createMutable(false),
    styles: createMutable<ReadonlySet<ImageStyleId>>(new Set()),
    tags: createMutable<ReadonlySet<number>>(new Set()),
    ageRanges: createMutable<ReadonlySet<AgeRangeId>>(new Set()),
    affiliations: createMutable<ReadonlySet<AffiliationId>>(new Set()),
  };
}

/** The chosen images that the table shows. */
export function selectedImages({ images, selected }: ImageTableState): EditableImage[] {
  const ids = selected.get();
  return images.get().filter(({ id }) => ids.has(id));
}

/** "(None)", "(All)" or "(2)" for an entry, counted when the dialog opens. */
export function countSelected<T>(table: ImageTableState, listOf: (image: EditableImage) => Mutable<ReadonlySet<T>>): (id: T) => string {
  const lists = selectedImages(table).map((image) => listOf(image).get());
  const all = table.selected.get().size;
  return (id) => {
    const count = lists.filter((list) => list.has(id)).length;
    if (count === 0) return STR_NONE;
    return count === all ? STR_ALL : `(${count})`;
  };
}
