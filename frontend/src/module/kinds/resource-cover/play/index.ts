// The Resource Cover player as the play shell takes it.
//
// Owns: entry/module/resource-cover/play/src/state.rs (create_state) and the kind's strategy object. Its Base is the shared
// one of the kinds that only show their board (groups/design/play/kind/base/state.ts).
// Legacy behavior: shared/rust/src/domain/module/body/resource_cover.rs:15-41 (PB-Q-resource-cover-03): the player shows the saved
// instructions, which no editor of this kind can write.
// Consumers: entries/module/resource-cover/play. Cases: index.test.tsx.
import { RESOURCE_COVER_STEPS } from "../../../../lib/module-body/resource-cover";
import { createBase, type Base } from "../../../groups/design/play/kind/base/state";
import type { PlayKind } from "../../../shell/play/entry/state";
import { startPlayer } from "../../../shell/play/kind/start";
import { rawDecoder, readDesignBaseContent, readEditorState, readField } from "../../../shell/play/raw-data";
import { checkStickersShown } from "../../../systems/stickers/embed/shown-host";
import { resourceCoverBody, type Mode, type RawData, type Step } from "../body";
import { ResourceCoverView } from "./base/base";
import { init, settings } from "./debug";

export const resourceCoverPlay: PlayKind<RawData, Mode, Step, Base> = {
  kind: "ResourceCover",
  body: resourceCoverBody,
  createOpts: (assetId, moduleId) => {
    init(assetId);
    const { data, skipLoadJig } = settings();
    return { assetId, moduleId, forceRaw: data, skipLoadJig };
  },
  decodeRaw: rawDecoder((value) => ({
    editor_state: readField(value, "editor_state", readEditorState(RESOURCE_COVER_STEPS.list)),
    base: readField(value, "base", readDesignBaseContent),
  })),
  initFromRaw: createBase,
  checkRender: (base) => checkStickersShown(base.stickers),
  View: ResourceCoverView,
};

/** The bundle's start (lib.rs main_js). */
export function startResourceCoverPlay(): Promise<void> {
  return startPlayer(resourceCoverPlay);
}
