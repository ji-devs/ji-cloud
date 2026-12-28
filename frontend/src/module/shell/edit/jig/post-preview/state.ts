// What the page after a JIG module's preview works on.
//
// Owns: PostPreview (components/src/module/_common/edit/jig/post_preview/state.rs). Consumers: entry/base/preview.tsx creates
// it; actions.ts, post-preview.tsx. Cases: post-preview.test.tsx.
import type { JigId, ModuleId, ModuleKind } from "../../../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../../../lib/async-loader";

export interface PostPreviewState {
  readonly moduleKind: ModuleKind;
  readonly jigId: JigId;
  readonly moduleId: ModuleId;
  readonly loader: AsyncLoader;
}

/** PostPreview::new. */
export function createPostPreview(moduleKind: ModuleKind, jigId: JigId, moduleId: ModuleId): PostPreviewState {
  return { moduleKind, jigId, moduleId, loader: createAsyncLoader() };
}
