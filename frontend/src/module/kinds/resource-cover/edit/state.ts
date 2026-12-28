// The Resource Cover editor as the edit shell takes it.
//
// Owns: entry/module/resource-cover/edit/src/state.rs (create_state) and the kind's strategy object.
// Consumers: entries/module/resource-cover/edit. Cases: state.test.ts.
import type { AssetId, ModuleId } from "../../../../contract/index";
import { initFromRaw, type DesignEditKind } from "../../../groups/design/edit/kind/base/actions";
import { createState as createDesignState } from "../../../groups/design/edit/kind/state";
import type { GenericState } from "../../../shell/edit/entry/state";
import type { ModuleEditStrategy } from "../../../shell/edit/entry/strategy";
import { startEditor } from "../../../shell/edit/kind/start";
import { resourceCoverBody, type Mode, type RawData, type Step } from "../body";
import { Main, MainBackground } from "./base/main/main";
import { Sidebar } from "./base/sidebar/sidebar";
import { createBase, type Base } from "./base/state";
import * as debug from "./debug";

const KIND: DesignEditKind<RawData, Step, Base> = {
  debugStep: () => debug.settings().step,
  createBase,
  Main,
  MainBackground,
  Sidebar,
};

export const resourceCoverEditStrategy: ModuleEditStrategy<RawData, Mode, Step, Base> = {
  body: resourceCoverBody,
  prints: "design",
  initFromRaw: (args) => initFromRaw(KIND, args),
};

export function createState(assetId: AssetId, moduleId: ModuleId): GenericState<RawData, Mode, Step, Base> {
  return createDesignState(resourceCoverEditStrategy, debug, assetId, moduleId);
}

/** The bundle's start (lib.rs main_js). */
export function startResourceCoverEdit(): Promise<void> {
  return startEditor({ kind: "ResourceCover", createState });
}
