// One row of the image table as the page edits it. Consumers: image-table, mass-editing.
import type { AffiliationId, AgeRangeId, CategoryId, ImageFileKind, ImageId, ImageMetadata, ImageStyleId } from "../../../contract/index";
import { createMutable, type Mutable } from "../../../lib/mutable";

export interface EditableImage {
  readonly id: ImageId;
  readonly name: Mutable<string>;
  readonly description: Mutable<string>;
  readonly isPremium: Mutable<boolean>;
  readonly kind: Mutable<ImageFileKind>;
  readonly styles: Mutable<ReadonlySet<ImageStyleId>>;
  readonly tags: Mutable<ReadonlySet<number>>;
  readonly ageRanges: Mutable<ReadonlySet<AgeRangeId>>;
  readonly affiliations: Mutable<ReadonlySet<AffiliationId>>;
  readonly categories: Mutable<ReadonlySet<CategoryId>>;
}

export function createEditableImage(image: ImageMetadata): EditableImage {
  const setOf = <T>(values: readonly T[]): Mutable<ReadonlySet<T>> => createMutable<ReadonlySet<T>>(new Set(values));
  return {
    id: image.id,
    name: createMutable(image.name),
    description: createMutable(image.description),
    isPremium: createMutable(image.is_premium),
    kind: createMutable(image.kind),
    styles: setOf(image.styles),
    tags: setOf(image.tags),
    ageRanges: setOf(image.age_ranges),
    affiliations: setOf(image.affiliations),
    categories: setOf(image.categories),
  };
}
