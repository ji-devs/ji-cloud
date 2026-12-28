// The Card Quiz player as the play shell takes it.
//
// Owns: entry/module/card-quiz/play/src/state.rs (create_state) and the kind's strategy object.
// Consumers: entries/module/card-quiz/play. Cases: index.test.tsx.
import { init as initCardsConfig } from "../../../groups/cards/play/config";
import { cardsRawDecoder, readBool, readField, readOption, readU32 } from "../../../groups/cards/play/raw-data";
import type { PlayKind } from "../../../shell/play/entry/state";
import { startPlayer } from "../../../shell/play/kind/start";
import { readU8 } from "../../../shell/play/raw-data";
import { cardQuizBody, type Mode, type RawData, type Step } from "../body";
import { CardQuizView } from "./base/base";
import { createBase, type Base } from "./base/state";
import { init, settings } from "./debug";

export const cardQuizPlay: PlayKind<RawData, Mode, Step, Base> = {
  kind: "CardQuiz",
  body: cardQuizBody,
  createOpts: (assetId, moduleId) => {
    init(assetId);
    const { data, skipLoadJig } = settings();
    return { assetId, moduleId, forceRaw: data, skipLoadJig };
  },
  decodeRaw: cardsRawDecoder((value) => ({
    n_choices: readField(value, "n_choices", readU8),
    swap: readField(value, "swap", readBool),
    n_rounds: readField(value, "n_rounds", readU32),
    time_limit: readField(value, "time_limit", readOption(readU32)),
  })),
  initFromRaw: (args) => createBase(args),
  View: CardQuizView,
};

/** The bundle's start (lib.rs main_js). */
export function startCardQuizPlay(): Promise<void> {
  // Read only by the debug fixture, which is made after this.
  initCardsConfig();
  return startPlayer(cardQuizPlay);
}
