// The Video player as the play shell takes it.
//
// Owns: entry/module/video/play/src/state.rs (create_state), the kind's strategy object, and how the data that the editor's
// preview sends is read (serde of shared/rust/src/domain/module/body/video.rs).
// Consumers: entries/module/video/play. Cases: index.test.ts.
import { VIDEO_MODES, VIDEO_STEPS } from "../../../../lib/module-body/video";
import { BaseView, checkRender } from "../../../groups/design/play/kind/base/base";
import { createBase, type Base } from "../../../groups/design/play/kind/base/state";
import type { PlayKind } from "../../../shell/play/entry/state";
import { startPlayer } from "../../../shell/play/kind/start";
import { rawDecoder, readDesignBaseContent, readEditorState, readField, readOneOf } from "../../../shell/play/raw-data";
import { videoBody, type Mode, type RawData, type Step } from "../body";
import { init, settings } from "./debug";

export const videoPlay: PlayKind<RawData, Mode, Step, Base> = {
  kind: "Video",
  body: videoBody,
  createOpts: (assetId, moduleId) => {
    init(assetId);
    const { data, skipLoadJig } = settings();
    return { assetId, moduleId, forceRaw: data, skipLoadJig };
  },
  decodeRaw: rawDecoder((value) => ({
    editor_state: readField(value, "editor_state", readEditorState(VIDEO_STEPS.list)),
    mode: readField(value, "mode", readOneOf(VIDEO_MODES.list)),
    base: readField(value, "base", readDesignBaseContent),
  })),
  initFromRaw: createBase,
  checkRender,
  View: BaseView,
};

/** The bundle's start (lib.rs main_js). */
export function startVideoPlay(): Promise<void> {
  return startPlayer(videoPlay);
}
