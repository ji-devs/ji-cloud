// One row of the image table as the page edits it, and its save (admin/src/image_table/editable_image.rs). The old fields that
// nothing read (size, translated description, dates) are not here (PB-Q-admin-media-31). Consumers: image-table, mass-editing.
import type { AffiliationId, AgeRangeId, CategoryId, Client, ImageFileKind, ImageId, ImageMetadata, ImageStyleId, ImageUpdateRequest } from "../../../contract/index";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { logError } from "../images/log";

export interface EditableImage {
  readonly id: ImageId;
  readonly name: Mutable<string>;
  readonly description: Mutable<string>;
  readonly isPremium: Mutable<boolean>;
  readonly kind: Mutable<ImageFileKind>;
  readonly publishAt: string | null;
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
    publishAt: image.publish_at,
    styles: setOf(image.styles),
    tags: setOf(image.tags),
    ageRanges: setOf(image.age_ranges),
    affiliations: setOf(image.affiliations),
    categories: setOf(image.categories),
  };
}

function updateRequest(image: EditableImage): ImageUpdateRequest {
  return {
    name: image.name.get(),
    description: image.description.get(),
    is_premium: image.isPremium.get(),
    publish_at: image.publishAt === null ? null : { At: image.publishAt },
    styles: [...image.styles.get()],
    age_ranges: [...image.ageRanges.get()],
    affiliations: [...image.affiliations.get()],
    categories: [...image.categories.get()],
    tags: [...image.tags.get()],
  };
}

/** Sends the whole record, whatever changed (editable_image.rs:88-114, PB-Q-admin-media-29). A failure is only logged. */
export async function saveImage(client: Pick<Client, "withAuth">, image: EditableImage): Promise<void> {
  const answer = await client.withAuth("image.UpdateMetadata", { image_id: image.id }, updateRequest(image));
  if (!answer.ok) logError("couldn't save!");
}
