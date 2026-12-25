// The Cover player as the play shell takes it.
//
// Owns: entry/module/cover/play/src/state.rs (create_state) and the kind's strategy object.
// Consumers: entries/module/cover/play. Cases: index.test.tsx.
import type { CoverPlaySettings } from "../../../../contract/index";
import { createBase, type Base } from "../../../groups/design/play/kind/base/state-cover-poster";
import type { PlayKind } from "../../../shell/play/entry/state";
import { startPlayer } from "../../../shell/play/kind/start";
import { checkStickersShown } from "../../../systems/stickers/embed/shown-host";
import { coverBody, type RawData, type Step } from "../body";
import { CoverView } from "./base/base";
import { init, settings } from "./debug";
import { decodeRaw } from "./raw-data";

export const coverPlay: PlayKind<RawData, null, Step, Base<CoverPlaySettings>> = {
  kind: "Cover",
  body: coverBody,
  createOpts: (assetId, moduleId) => {
    init(assetId);
    const { data, skipLoadJig } = settings();
    return { assetId, moduleId, forceRaw: data, skipLoadJig };
  },
  decodeRaw,
  initFromRaw: (args) => createBase(args),
  checkRender: (base) => checkStickersShown(base.stickers),
  View: CoverView,
};

/** The bundle's start (lib.rs main_js). */
export function startCoverPlay(): Promise<void> {
  return startPlayer(coverPlay);
}
