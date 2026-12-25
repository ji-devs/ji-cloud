// The Memory player as the play shell takes it.
//
// Owns: entry/module/memory/play/src/state.rs (create_state) and the kind's strategy object.
// Consumers: entries/module/memory/play. Cases: index.test.tsx.
import { cardsRawDecoder, readField, readOption, readU32 } from "../../../groups/cards/play/raw-data";
import type { PlayKind } from "../../../shell/play/entry/state";
import { startPlayer } from "../../../shell/play/kind/start";
import { memoryBody, type Mode, type RawData, type Step } from "../body";
import { MemoryView } from "./base/base";
import { createBase, type Base } from "./base/state";
import { init, settings } from "./debug";

export const memoryPlay: PlayKind<RawData, Mode, Step, Base> = {
  kind: "Memory",
  body: memoryBody,
  createOpts: (assetId, moduleId) => {
    init(assetId);
    const { data, skipLoadJig } = settings();
    return { assetId, moduleId, forceRaw: data, skipLoadJig };
  },
  decodeRaw: cardsRawDecoder((settings) => ({
    time_limit: readField(settings, "time_limit", readOption(readU32)),
    pairs_to_display: readField(settings, "pairs_to_display", readOption(readU32)),
  })),
  initFromRaw: (args) => createBase(args),
  View: MemoryView,
};

/** The bundle's start (lib.rs main_js). */
export function startMemoryPlay(): Promise<void> {
  return startPlayer(memoryPlay);
}
