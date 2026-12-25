// The Talking Poster editor as the edit shell takes it.
//
// Owns: entry/module/poster/edit/src/state.rs (create_state) and the kind's strategy object.
// Consumers: entries/module/poster/edit. Cases: state.test.ts.
import { createComponent } from "@solidjs/web";
import type { AssetId, ModuleId } from "../../../../contract/index";
import { initFromRaw, type DesignEditKind } from "../../../groups/design/edit/kind/base/actions";
import { MainCoverPoster, MainCoverPosterBackground } from "../../../groups/design/edit/kind/base/main/main-cover-poster";
import { Sidebar } from "../../../groups/design/edit/kind/base/sidebar/sidebar";
import type { SidebarState } from "../../../groups/design/edit/kind/base/sidebar/state";
import { createState as createDesignState } from "../../../groups/design/edit/kind/state";
import type { GenericState } from "../../../shell/edit/entry/state";
import type { ModuleEditStrategy } from "../../../shell/edit/entry/strategy";
import { startEditor } from "../../../shell/edit/kind/start";
import { posterBody, type Mode, type RawData, type Step } from "../body";
import { Step1 } from "./base/sidebar/step-1/step-1";
import { Step2 } from "./base/sidebar/step-2/step-2";
import { Step3 } from "./base/sidebar/step-3/step-3";
import { createBase, type Base } from "./base/state";
import * as debug from "./debug";

const STEPS = { One: Step1, Two: Step2, Three: Step3 };

const posterEditKind: DesignEditKind<RawData, Step, Base> = {
  debugStep: () => debug.settings().step,
  createBase,
  Main: MainCoverPoster,
  MainBackground: MainCoverPosterBackground,
  Sidebar: (props) => createComponent(Sidebar<SidebarState<Base>>, { state: props.state, steps: STEPS }),
};

export const posterEditStrategy: ModuleEditStrategy<RawData, Mode, Step, Base> = {
  body: posterBody,
  prints: "design",
  initFromRaw: (args) => initFromRaw(posterEditKind, args),
};

export function createState(assetId: AssetId, moduleId: ModuleId): GenericState<RawData, Mode, Step, Base> {
  return createDesignState(posterEditStrategy, debug, assetId, moduleId);
}

/** The bundle's start (lib.rs main_js). */
export function startPosterEdit(): Promise<void> {
  return startEditor({ kind: "Poster", createState });
}
