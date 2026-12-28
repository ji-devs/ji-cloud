// The Find the Answer editor as the edit shell takes it.
//
// Owns: entry/module/find-answer/edit/src/state.rs (create_state), init_from_raw of base/actions.rs through the shared
// one, and the kind's strategy object.
// Consumers: entries/module/find-answer/edit. Cases: state.test.ts.
import type { AssetId, ModuleId } from "../../../../contract/index";
import { initFromRaw } from "../../../groups/design/edit/kind/base/actions";
import { createState as createDesignState } from "../../../groups/design/edit/kind/state";
import type { GenericState } from "../../../shell/edit/entry/state";
import type { ModuleEditStrategy } from "../../../shell/edit/entry/strategy";
import { startEditor } from "../../../shell/edit/kind/start";
import { findAnswerBody, type Mode, type RawData, type Step } from "../body";
import { Main, MainBackground } from "./base/main/main";
import { FindAnswerSidebar } from "./base/sidebar/sidebar";
import { createBase, type Base } from "./base/state";
import * as debug from "./debug";

export const findAnswerEditStrategy: ModuleEditStrategy<RawData, Mode, Step, Base> = {
  body: findAnswerBody,
  initFromRaw: (args) =>
    initFromRaw<RawData, Step, Base>({ debugStep: () => debug.settings().step, createBase, Main, MainBackground, Sidebar: FindAnswerSidebar }, args),
};

export function createState(assetId: AssetId, moduleId: ModuleId): GenericState<RawData, Mode, Step, Base> {
  return createDesignState(findAnswerEditStrategy, debug, assetId, moduleId);
}

/** The bundle's start (lib.rs main_js). */
export function startFindAnswerEdit(): Promise<void> {
  return startEditor({ kind: "FindAnswer", createState });
}
