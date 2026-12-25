// The Cover editor as the edit shell takes it.
//
// Owns: entry/module/cover/edit/src/state.rs (create_state) and the kind's strategy object.
// Consumers: entries/module/cover/edit. Cases: state.test.ts.
import type { AssetId, ModuleId } from "../../../../contract/index";
import { initFromRaw } from "../../../groups/design/edit/kind/base/actions";
import { MainCoverPoster, MainCoverPosterBackground } from "../../../groups/design/edit/kind/base/main/main-cover-poster";
import { createState as createDesignState } from "../../../groups/design/edit/kind/state";
import type { GenericState } from "../../../shell/edit/entry/state";
import type { ModuleEditStrategy } from "../../../shell/edit/entry/strategy";
import { startEditor } from "../../../shell/edit/kind/start";
import { coverBody, type RawData, type Step } from "../body";
import { CoverSidebar } from "./base/sidebar/sidebar";
import { createBase, type Base } from "./base/state";
import * as debug from "./debug";

export const coverEditStrategy: ModuleEditStrategy<RawData, null, Step, Base> = {
  body: coverBody,
  prints: "design",
  initFromRaw: (args) =>
    initFromRaw<RawData, Step, Base>(
      { debugStep: () => debug.settings().step, createBase, Main: MainCoverPoster, MainBackground: MainCoverPosterBackground, Sidebar: CoverSidebar },
      args,
    ),
};

export function createState(assetId: AssetId, moduleId: ModuleId): GenericState<RawData, null, Step, Base> {
  return createDesignState(coverEditStrategy, debug, assetId, moduleId);
}

/** The bundle's start (lib.rs main_js). */
export function startCoverEdit(): Promise<void> {
  return startEditor({ kind: "Cover", createState });
}
