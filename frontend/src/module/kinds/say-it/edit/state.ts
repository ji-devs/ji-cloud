// The editor of a Say It as the edit shell takes it.
//
// Consumers: entries/module/say-it/edit. Cases: editor.test.tsx.
import type { AssetId, ModuleId } from "../../../../contract/index";
import { initFromRaw, type DesignEditKind } from "../../../groups/design/edit/kind/base/actions";
import { createState as createDesignState } from "../../../groups/design/edit/kind/state";
import type { GenericState } from "../../../shell/edit/entry/state";
import type { ModuleEditStrategy } from "../../../shell/edit/entry/strategy";
import { startEditor } from "../../../shell/edit/kind/start";
import { sayItBody, type RawData, type Step } from "../body";
import { Main, MainBackground } from "./base/main/main";
import { SayItSidebar } from "./base/sidebar/sidebar";
import { createBase, type Base } from "./base/state";
import * as debug from "./debug";

const KIND: DesignEditKind<RawData, Step, Base> = {
  debugStep: () => debug.settings().step,
  createBase,
  Main,
  MainBackground,
  Sidebar: SayItSidebar,
};

export const sayItEditStrategy: ModuleEditStrategy<RawData, null, Step, Base> = {
  body: sayItBody,
  initFromRaw: (args) => initFromRaw(KIND, args),
};

export function createState(assetId: AssetId, moduleId: ModuleId): GenericState<RawData, null, Step, Base> {
  return createDesignState(sayItEditStrategy, debug, assetId, moduleId);
}

/** The bundle's start. */
export function startSayItEdit(): Promise<void> {
  return startEditor({ kind: "SayIt", createState });
}
