// The Alef-Bet Wheel editor as the edit shell takes it.
//
// Consumers: entries/module/alef-bet-wheel/edit. Cases: editor.test.tsx, corpus.test.ts.
import type { AssetId, ModuleId } from "../../../../contract/index";
import { initFromRaw, type DesignEditKind } from "../../../groups/design/edit/kind/base/actions";
import { createState as createDesignState } from "../../../groups/design/edit/kind/state";
import type { GenericState } from "../../../shell/edit/entry/state";
import type { ModuleEditStrategy } from "../../../shell/edit/entry/strategy";
import { startEditor } from "../../../shell/edit/kind/start";
import { alefBetWheelBody, type Mode, type RawData, type Step } from "../body";
import { Main, MainBackground } from "./base/main/main";
import { AlefBetWheelSidebar } from "./base/sidebar/sidebar";
import { createBase, type Base } from "./base/state";
import { ChooseIllustration } from "./choose-illustration";
import * as debug from "./debug";

const KIND: DesignEditKind<RawData, Step, Base> = {
  debugStep: () => debug.settings().step,
  createBase,
  Main,
  MainBackground,
  Sidebar: AlefBetWheelSidebar,
};

export const alefBetWheelEditStrategy: ModuleEditStrategy<RawData, Mode, Step, Base> = {
  body: alefBetWheelBody,
  ChooseModeFallback: ChooseIllustration,
  initFromRaw: (args) => initFromRaw(KIND, args),
};

export function createState(assetId: AssetId, moduleId: ModuleId): GenericState<RawData, Mode, Step, Base> {
  return createDesignState(alefBetWheelEditStrategy, debug, assetId, moduleId);
}

/** The bundle's start. */
export function startAlefBetWheelEdit(): Promise<void> {
  return startEditor({ kind: "AlefBetWheel", createState });
}
