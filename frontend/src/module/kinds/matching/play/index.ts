// The Matching player as the play shell takes it.
//
// Owns: entry/module/matching/play/src/state.rs (create_state), its lib.rs and the kind's strategy object.
// Consumers: entries/module/matching/play.
import { CardsGameView } from "../../../groups/cards/play/kind/base/base";
import { init as initCardsConfig } from "../../../groups/cards/play/config";
import { cardsRawDecoder, readBool, readField, readOption, readU32 } from "../../../groups/cards/play/raw-data";
import type { PlayKind } from "../../../shell/play/entry/state";
import { createSkipPlayOpts } from "../../../shell/play/kind/state-drag-drop-matching";
import { startPlayer } from "../../../shell/play/kind/start";
import { readU8 } from "../../../shell/play/raw-data";
import { matchingBody, type Mode, type RawData, type Step } from "../body";
import { GameView } from "./base/game/game";
import { createBase, type Base } from "./base/state";
import { init, settings } from "./debug";

export const matchingPlay: PlayKind<RawData, Mode, Step, Base> = {
  kind: "Matching",
  body: matchingBody,
  createOpts: (assetId, moduleId) => {
    init(assetId);
    return createSkipPlayOpts(assetId, moduleId, settings());
  },
  decodeRaw: cardsRawDecoder((settings) => ({
    n_choices: readField(settings, "n_choices", readU8),
    swap: readField(settings, "swap", readBool),
    n_rounds: readField(settings, "n_rounds", readU32),
    time_limit: readField(settings, "time_limit", readOption(readU32)),
  })),
  initFromRaw: (args) => createBase(args),
  View: (props) => CardsGameView({ get base() { return props.base; }, GameView }),
};

/** The bundle's start (lib.rs main_js). */
export function startMatchingPlay(): Promise<void> {
  initCardsConfig();
  return startPlayer(matchingPlay);
}
