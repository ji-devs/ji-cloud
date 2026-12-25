// The Listen & Learn player as the play shell takes it.
//
// Owns: entry/module/tapping-board/play/src/state.rs (create_state) and the kind's strategy object.
// Consumers: entries/module/tapping-board/play. Cases: index.test.tsx.
import type { PlayKind } from "../../../shell/play/entry/state";
import { checkStickersShown } from "../../../systems/stickers/embed/shown-host";
import { startPlayer } from "../../../shell/play/kind/start";
import { tappingBoardBody, type Mode, type RawData, type Step } from "../body";
import { TappingBoardView } from "./base/base";
import { createBase, type Base } from "./base/state";
import { init, settings } from "./debug";
import { decodeRaw } from "./raw-data";

export const tappingBoardPlay: PlayKind<RawData, Mode, Step, Base> = {
  kind: "TappingBoard",
  body: tappingBoardBody,
  createOpts: (assetId, moduleId) => {
    init(assetId);
    const { data, skipLoadJig } = settings();
    return { assetId, moduleId, forceRaw: data, skipLoadJig };
  },
  decodeRaw,
  initFromRaw: createBase,
  // Legacy behavior: play/src/base/dom.rs:12-23 (PB-Q-shared-board-508): a sticker that cannot be shown is a crash while the
  // view is made, so nothing of the player appears.
  checkRender: (base) => checkStickersShown(base.stickers),
  View: TappingBoardView,
};

/** The bundle's start (lib.rs main_js). */
export function startTappingBoardPlay(): Promise<void> {
  return startPlayer(tappingBoardPlay);
}
