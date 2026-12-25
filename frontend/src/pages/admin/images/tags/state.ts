// The image tags of the database (admin/src/images/tags/state.rs). Consumers: tags.tsx, actions.ts.
import type { ImageTagResponse } from "../../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../../lib/mutable";

export interface ImageTagsState {
  readonly loader: AsyncLoader;
  readonly list: Mutable<readonly ImageTagResponse[]>;
}

export function createImageTagsState(): ImageTagsState {
  return { loader: createAsyncLoader(), list: createMutable<readonly ImageTagResponse[]>([]) };
}
