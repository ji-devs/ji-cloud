// The image table: its rows, the ticked ones, and the page (admin/src/image_table/state.rs). Consumers: image-table.tsx,
// actions.ts, mass-editing. Cases: image-table.test.tsx.
import type { ImageId } from "../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { createTasks, type Tasks } from "../tasks";
import type { EditableImage } from "./editable-image";

export interface ImageTableState {
  /** Of the pages. */
  readonly loader: AsyncLoader;
  /** Of every change of an image. */
  readonly tasks: Tasks;
  /** The page could not be loaded. */
  readonly isFailed: Mutable<boolean>;
  /** Each set to true makes a new dialog. */
  readonly massEditing: Mutable<boolean>;
  readonly selected: Mutable<ReadonlySet<ImageId>>;
  readonly images: Mutable<readonly EditableImage[]>;
  /** Null: all images. */
  query: string | null;
  /** From 0. */
  readonly activePage: Mutable<number>;
  /** Null until the first list. */
  readonly totalPages: Mutable<number | null>;
}

export function createImageTableState(): ImageTableState {
  return {
    loader: createAsyncLoader(),
    tasks: createTasks(),
    isFailed: createMutable(false),
    massEditing: createMutable(false),
    selected: createMutable<ReadonlySet<ImageId>>(new Set()),
    images: createMutable<readonly EditableImage[]>([]),
    query: null,
    activePage: createMutable(0),
    totalPages: createMutable<number | null>(null),
  };
}

export const clearSelected = (state: ImageTableState): void => state.selected.set(new Set());
