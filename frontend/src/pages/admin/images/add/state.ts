// What the "Add Images" page holds: the chosen kind of image, its hidden file field, and the loader
// (admin/src/images/add/state.rs). Consumers: add.tsx, actions.ts.
import type { ImageSize } from "../../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../../lib/async-loader";

export interface AddState {
  /** The size of the next image: the sticker option is chosen at first. */
  size: ImageSize;
  fileInput: HTMLInputElement | undefined;
  readonly loader: AsyncLoader;
}

export function createAddState(): AddState {
  return { size: "Sticker", fileInput: undefined, loader: createAsyncLoader() };
}
