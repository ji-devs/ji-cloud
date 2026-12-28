// The Shoresh Wheel editor as the edit shell takes it.
//
// Consumers: entries/module/shoresh-wheel/edit. Cases: editor.test.tsx, corpus.test.ts.
import type { AssetId, ModuleId } from "../../../../contract/index";
import { initFromRaw, type DesignEditKind } from "../../../groups/design/edit/kind/base/actions";
import { createState as createDesignState } from "../../../groups/design/edit/kind/state";
import type { GenericState } from "../../../shell/edit/entry/state";
import type { ModuleEditStrategy } from "../../../shell/edit/entry/strategy";
import { startEditor } from "../../../shell/edit/kind/start";
import { shoreshWheelBody, type Mode, type RawData, type Step } from "../body";
import { Main, MainBackground } from "./base/main/main";
import { ShoreshWheelSidebar } from "./base/sidebar/sidebar";
import { createBase, type Base } from "./base/state";
import { ChooseIllustration } from "./choose-illustration";
import * as debug from "./debug";

const KIND: DesignEditKind<RawData, Step, Base> = {
  debugStep: () => debug.settings().step,
  createBase,
  Main,
  MainBackground,
  Sidebar: ShoreshWheelSidebar,
};

export const shoreshWheelEditStrategy: ModuleEditStrategy<RawData, Mode, Step, Base> = {
  body: shoreshWheelBody,
  ChooseModeFallback: ChooseIllustration,
  initFromRaw: (args) => initFromRaw(KIND, args),
};

export function createState(assetId: AssetId, moduleId: ModuleId): GenericState<RawData, Mode, Step, Base> {
  return createDesignState(shoreshWheelEditStrategy, debug, assetId, moduleId);
}

/** The bundle's start. */
export function startShoreshWheelEdit(): Promise<void> {
  return startEditor({ kind: "ShoreshWheel", createState });
}
