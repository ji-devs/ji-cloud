// The Find the Answer player as the play shell takes it.
//
// Owns: entry/module/find-answer/play/src/state.rs (create_state) and the kind's strategy object.
// Consumers: entries/module/find-answer/play. Cases: index.test.tsx.
import type { PlayKind } from "../../../shell/play/entry/state";
import { startPlayer } from "../../../shell/play/kind/start";
import { checkStickersShown } from "../../../systems/stickers/embed/shown-host";
import { findAnswerBody, type Mode, type RawData, type Step } from "../body";
import { FindAnswerView } from "./base/base";
import { createBase, type Base } from "./base/state";
import { init, settings } from "./debug";
import { decodeRaw } from "./raw-data";

export const findAnswerPlay: PlayKind<RawData, Mode, Step, Base> = {
  kind: "FindAnswer",
  body: findAnswerBody,
  createOpts: (assetId, moduleId) => {
    init(assetId);
    const { data, skipLoadJig } = settings();
    return { assetId, moduleId, forceRaw: data, skipLoadJig };
  },
  decodeRaw,
  initFromRaw: createBase,
  // Legacy behavior: play/src/base/dom.rs:29-93 (PB-Q-shared-board-508): a sticker that cannot be shown is a crash while the
  // view is made, so nothing of the player appears.
  checkRender: (base) => checkStickersShown(base.stickers),
  View: FindAnswerView,
};

/** The bundle's start (lib.rs main_js). */
export function startFindAnswerPlay(): Promise<void> {
  return startPlayer(findAnswerPlay);
}
