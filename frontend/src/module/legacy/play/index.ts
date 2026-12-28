// The Legacy player as the play shell takes it: it plays the slides that came from the old TapTapSee games.
//
// Owns: entry/module/legacy/play/src/{lib,router,state}.rs (main_js, create_state) and the kind's strategy object.
// Consumers: entries/module/legacy/play. Cases: index.test.tsx.
import type { LegacyModuleData } from "../../../contract/index";
import { legacyBodyExt } from "../../../lib/module-body/legacy";
import type { PlayKind } from "../../shell/play/entry/state";
import { startPlayer } from "../../shell/play/kind/start";
import { BaseView, checkRender } from "./base/base";
import { makeGifWorker } from "./base/design/sticker/animation/make-worker";
import { createBase, type Base } from "./base/state";
import { init, loadDebugGame, settings } from "./debug";
import { decodeRaw } from "./raw-data";

export const legacyPlay: PlayKind<LegacyModuleData, null, null, Base> = {
  kind: "Legacy",
  body: legacyBodyExt,
  createOpts: (assetId, moduleId) => {
    init(assetId);
    const { data, skipLoadJig } = settings();
    return { assetId, moduleId, forceRaw: data, skipLoadJig };
  },
  decodeRaw,
  initFromRaw: (args) => createBase(args, makeGifWorker),
  checkRender,
  View: BaseView,
};

/** The bundle's start (lib.rs main_js). */
export function startLegacyPlay(): Promise<void> {
  return startPlayer(legacyPlay, loadDebugGame);
}
