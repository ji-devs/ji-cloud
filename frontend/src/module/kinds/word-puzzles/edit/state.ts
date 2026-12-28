// The Word Puzzles editor as the edit shell takes it.
//
// Owns: entry/module/word-puzzles/edit/src/state.rs (create_state) and the kind's strategy object.
// Consumers: entries/module/word-puzzles/edit. Cases: base/actions.test.ts.
import type { AssetId, ModuleId } from "../../../../contract/index";
import { createState as createDesignState } from "../../../groups/design/edit/kind/state";
import type { GenericState } from "../../../shell/edit/entry/state";
import type { ModuleEditStrategy } from "../../../shell/edit/entry/strategy";
import { startEditor } from "../../../shell/edit/kind/start";
import { wordPuzzlesBody, type Mode, type RawData, type Step } from "../body";
import { initFromRaw } from "./base/init";
import type { Base } from "./base/state";
import * as debug from "./debug";
import { otherGames } from "./other-game";
import { WpChooseIllustration } from "./wp-choose-illustration";

export const wordPuzzlesEditStrategy: ModuleEditStrategy<RawData, Mode, Step, Base> = {
  body: wordPuzzlesBody,
  ChooseModeFallback: WpChooseIllustration,
  otherModes: otherGames,
  rawFields: { leftOut: { assess_review: "none" } },
  initFromRaw,
};

export function createState(assetId: AssetId, moduleId: ModuleId): GenericState<RawData, Mode, Step, Base> {
  return createDesignState(wordPuzzlesEditStrategy, debug, assetId, moduleId);
}

/** The bundle's start (lib.rs main_js). */
export function startWordPuzzlesEdit(): Promise<void> {
  return startEditor({ kind: "WordPuzzles", createState });
}
