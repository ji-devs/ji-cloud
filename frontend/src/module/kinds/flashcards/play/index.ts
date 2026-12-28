// The Flashcards player as the play shell takes it.
//
// Owns: entry/module/flashcards/play/src/state.rs (create_state) and the kind's strategy object.
// Consumers: entries/module/flashcards/play. Cases: index.test.tsx.
import type { DisplayMode } from "../../../../contract/index";
import { init as initCardsConfig } from "../../../groups/cards/play/config";
import { cardsRawDecoder, readBool, readField, readOption, readU32 } from "../../../groups/cards/play/raw-data";
import type { PlayKind } from "../../../shell/play/entry/state";
import { startPlayer } from "../../../shell/play/kind/start";
import { readOneOf } from "../../../shell/play/raw-data";
import { flashcardsBody, type Mode, type RawData, type Step } from "../body";
import { FlashcardsView } from "./base/base";
import { createBase, type Base } from "./base/state";
import { init, settings } from "./debug";

const DISPLAY_MODES = ["Single", "Double"] as const satisfies readonly DisplayMode[];

export const flashcardsPlay: PlayKind<RawData, Mode, Step, Base> = {
  kind: "Flashcards",
  body: flashcardsBody,
  createOpts: (assetId, moduleId) => {
    init(assetId);
    const { data, skipLoadJig } = settings();
    return { assetId, moduleId, forceRaw: data, skipLoadJig };
  },
  decodeRaw: cardsRawDecoder((value) => ({
    display_mode: readField(value, "display_mode", readOneOf(DISPLAY_MODES)),
    view_pairs: readField(value, "view_pairs", readOption(readU32)),
    swap: readField(value, "swap", readBool),
  })),
  initFromRaw: (args) => createBase(args),
  View: FlashcardsView,
};

/** The bundle's start (lib.rs main_js). */
export function startFlashcardsPlay(): Promise<void> {
  // Read only by the debug fixture, which is made after this.
  initCardsConfig();
  return startPlayer(flashcardsPlay);
}
