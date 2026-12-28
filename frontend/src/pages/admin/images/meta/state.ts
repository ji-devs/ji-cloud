// One image as its page edits it, and what the page shows of it (admin/src/images/meta/state.rs). Consumers: meta.tsx,
// actions.ts and the sections.
import type {
  AffiliationId,
  AgeRangeId,
  CategoryId,
  ImageAiSessionId,
  ImageAiSessionListResponse,
  ImageFileKind,
  ImageId,
  ImageMetadata,
  ImageStyleId,
  ImageTagResponse,
  MetadataResponse,
} from "../../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { createTasks, type Tasks } from "../../tasks";
import type { TreeCategory } from "./sections/tree-category";

/** "ai-edit" is not in the URL: a reload returns to the summary. */
export type Section = "general" | "categories" | "summary" | "ai-edit";

/** The image's values. Its lists keep the order of insertion. */
export interface EditableImage {
  /** Set again, to the same id, when the picture was replaced: the picture then loads once more. */
  readonly id: Mutable<ImageId>;
  readonly name: Mutable<string>;
  readonly description: Mutable<string>;
  readonly isPremium: Mutable<boolean>;
  readonly kind: Mutable<ImageFileKind>;
  readonly styles: Mutable<ReadonlySet<ImageStyleId>>;
  readonly ageRanges: Mutable<ReadonlySet<AgeRangeId>>;
  readonly affiliations: Mutable<ReadonlySet<AffiliationId>>;
  readonly tags: Mutable<ReadonlySet<number>>;
  readonly categories: Mutable<ReadonlySet<CategoryId>>;
  /** As the page loaded it. */
  readonly original: ImageMetadata;
}

export interface LoadedImage {
  readonly image: EditableImage;
  readonly categories: readonly TreeCategory[];
  readonly metadata: MetadataResponse;
  /** Those the database knows. */
  readonly tags: readonly ImageTagResponse[];
}

export interface MetaState {
  readonly id: ImageId;
  readonly section: Mutable<Section>;
  readonly loader: AsyncLoader;
  /** Of every change of the image. */
  readonly tasks: Tasks;
  /** Changes with each change that was saved. */
  readonly saves: Mutable<number>;
  /** Why there is nothing to show. */
  readonly failure: Mutable<"missing" | "failed" | null>;
  readonly loaded: Mutable<LoadedImage | null>;
  readonly deleteModal: Mutable<boolean>;
  fileInput: HTMLInputElement | undefined;
  /** The session open in "ai-edit". */
  readonly sessionId: Mutable<ImageAiSessionId | null>;
  /** Whether "Edit a copy with AI" is offered: the last request for the copies was answered. */
  readonly aiAvailable: Mutable<boolean>;
  readonly aiCopies: Mutable<ImageAiSessionListResponse | null>;
}

export function createMetaState(id: ImageId, isNew: boolean): MetaState {
  return {
    id,
    section: createMutable<Section>(isNew ? "general" : "summary"),
    loader: createAsyncLoader(),
    tasks: createTasks(),
    saves: createMutable(0),
    failure: createMutable<"missing" | "failed" | null>(null),
    loaded: createMutable<LoadedImage | null>(null),
    deleteModal: createMutable(false),
    fileInput: undefined,
    sessionId: createMutable<ImageAiSessionId | null>(null),
    aiAvailable: createMutable(false),
    aiCopies: createMutable<ImageAiSessionListResponse | null>(null),
  };
}

export function createEditableImage(image: ImageMetadata): EditableImage {
  const setOf = <T>(values: readonly T[]): Mutable<ReadonlySet<T>> => createMutable<ReadonlySet<T>>(new Set(values));
  return {
    id: createMutable(image.id),
    name: createMutable(image.name),
    description: createMutable(image.description),
    isPremium: createMutable(image.is_premium),
    kind: createMutable(image.kind),
    styles: setOf(image.styles),
    ageRanges: setOf(image.age_ranges),
    affiliations: setOf(image.affiliations),
    tags: setOf(image.tags),
    categories: setOf(image.categories),
    original: image,
  };
}

/** Puts an id into a set or takes it out; returns the new list. */
export function toggleIn<T>(ids: Mutable<ReadonlySet<T>>, id: T, isIn: boolean): T[] {
  return [
    ...ids.update((before) => {
      const after = new Set(before);
      if (isIn) after.add(id);
      else after.delete(id);
      return after;
    }),
  ];
}
