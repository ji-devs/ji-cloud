// The debug fixture of the Flashcards player: a fixed module on the nil asset, without any request for a JIG.
//
// Owns: entry/module/flashcards/play/src/debug.rs. Its variants for the picture modes, without pairs and without content are
// chosen by nothing, and its no_shuffle and ending are read by nothing, so they are not here. External contract: the URL
// /module/flashcards/play/jig/00000000-0000-0000-0000-000000000000/<module id>, which the browser tests open.
// Consumers: index.ts. Cases: index.test.tsx.
import type { AssetId, CardPair } from "../../../../contract/index";
import { assetIdUuid } from "../../../../lib/asset-id";
import { unwrapJi, unwrapOkJi } from "../../../../lib/crash";
import { newModuleAssist } from "../../../../lib/module-body/body";
import { newCardsBaseContent } from "../../../../lib/module-body/cards";
import { getDebugPairs } from "../../../groups/cards/play/config";
import type { RawData } from "../body";

export interface DebugSettings {
  readonly data?: RawData;
  readonly skipLoadJig: boolean;
}

const NIL_UUID = "00000000-0000-0000-0000-000000000000";
const STR_INSTRUCTIONS = "Hello world!";
const DEFAULT_SETTINGS: DebugSettings = { skipLoadJig: false };

function fixture(): DebugSettings {
  const mode = "Lettering";
  const pairs = getDebugPairs(mode).map(([left, right]): CardPair => [
    { audio: null, card_content: { Text: left } },
    { audio: null, card_content: { Text: right } },
  ]);
  return {
    data: {
      content: {
        player_settings: { display_mode: "Double", view_pairs: null, swap: false },
        base: { ...newCardsBaseContent(mode, "Chalkboard"), instructions: newModuleAssist(STR_INSTRUCTIONS, null), pairs },
      },
    },
    skipLoadJig: true,
  };
}

let current: DebugSettings | undefined;

/**
 * The nil id of any asset type gets the fixture.
 * Legacy behavior: entry/module/flashcards/play/src/debug.rs:134-143 (PB-T105-debug-second-url): called once per page; a
 * second player URL in the same page, also one with only another hash, is a crash (OnceCell::set). The running game stays.
 */
export function init(assetId: AssetId): void {
  unwrapOkJi(current === undefined ? { ok: true, value: undefined } : { ok: false, error: "debug settings are already set" });
  current = assetIdUuid(assetId) === NIL_UUID ? fixture() : DEFAULT_SETTINGS;
}

export function settings(): DebugSettings {
  return unwrapJi(current);
}
