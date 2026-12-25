// The Talking Poster player as the play shell takes it.
//
// Owns: entry/module/poster/play/src/state.rs (create_state) and the kind's strategy object.
// Consumers: entries/module/poster/play. Cases: index.test.tsx.
import { createBase } from "../../../groups/design/play/kind/base/state-cover-poster";
import type { PlayKind } from "../../../shell/play/entry/state";
import { startPlayer } from "../../../shell/play/kind/start";
import { checkStickersShown } from "../../../systems/stickers/embed/shown-host";
import { posterBody, type Mode, type RawData, type Step } from "../body";
import { PosterView, type Base } from "./base/base";
import { init, settings } from "./debug";
import { decodeRaw } from "./raw-data";

export const posterPlay: PlayKind<RawData, Mode, Step, Base> = {
  kind: "Poster",
  body: posterBody,
  createOpts: (assetId, moduleId) => {
    init(assetId);
    const { data, skipLoadJig } = settings();
    return { assetId, moduleId, forceRaw: data, skipLoadJig };
  },
  decodeRaw,
  initFromRaw: createBase,
  checkRender: (base) => checkStickersShown(base.stickers),
  View: PosterView,
};

/** The bundle's start (lib.rs main_js). */
export function startPosterPlay(): Promise<void> {
  return startPlayer(posterPlay);
}
