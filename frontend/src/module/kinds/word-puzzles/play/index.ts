// The Word Puzzles player as the play shell takes it.
//
// Owns: entry/module/word-puzzles/play/src/state.rs (create_state) and the kind's strategy object.
// Consumers: entries/module/word-puzzles/play. Cases: index.test.ts.
import { isRtlLanguage } from "../../../../lib/module-body/word-puzzles/domain";
import type { PlayKind } from "../../../shell/play/entry/state";
import { startPlayer } from "../../../shell/play/kind/start";
import { wordPuzzlesBody, type Mode, type RawData, type Step } from "../body";
import { HEBREW_FONT } from "../config";
import { WordPuzzlesView } from "./base/base";
import { createBase, type Base } from "./base/state";
import { init, settings } from "./debug";
import { decodeRaw } from "./raw-data";

export const wordPuzzlesPlay: PlayKind<RawData, Mode, Step, Base> = {
  kind: "WordPuzzles",
  body: wordPuzzlesBody,
  createOpts: (assetId, moduleId) => {
    init(assetId);
    const { data, skipLoadJig } = settings();
    return { assetId, moduleId, forceRaw: data, skipLoadJig };
  },
  decodeRaw,
  extraFonts: ({ content }) => (content !== null && isRtlLanguage(content.topic.language) ? HEBREW_FONT : ""),
  initFromRaw: (args) => createBase(args),
  View: WordPuzzlesView,
};

/** The bundle's start (lib.rs main_js). */
export function startWordPuzzlesPlay(): Promise<void> {
  return startPlayer(wordPuzzlesPlay);
}
