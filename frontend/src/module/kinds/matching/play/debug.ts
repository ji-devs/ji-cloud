// The debug fixture of the Matching player: the words of the card editors' lists on the nil asset, without any request for a
// JIG and without the play button.
//
// Owns: entry/module/matching/play/src/debug.rs. External contract: the URL
// /module/matching/play/jig/00000000-0000-0000-0000-000000000000/<module id>, which the browser tests open.
// Consumers: index.ts. Cases: debug.test.ts.
import type { AssetId, CardsCard } from "../../../../contract/index";
import { assetIdUuid } from "../../../../lib/asset-id";
import { unwrapJi, unwrapOkJi } from "../../../../lib/crash";
import { newCardsBaseContent } from "../../../../lib/module-body/cards";
import { defaultMatchingPlayerSettings } from "../../../../lib/module-body/matching";
import { getDebugPairs } from "../../../groups/cards/play/config";
import type { RawData } from "../body";

export interface DebugSettings {
  readonly data?: RawData;
  readonly skipLoadJig: boolean;
  readonly skipPlay: boolean;
}

const NIL_UUID = "00000000-0000-0000-0000-000000000000";
const DEBUG_ROUNDS = 8;

const DEFAULT_SETTINGS: DebugSettings = { skipLoadJig: false, skipPlay: false };

function textCard(text: string): CardsCard {
  return { audio: null, card_content: { Text: text } };
}

/** The first two pairs twice. */
function fixture(): RawData {
  const words = getDebugPairs("Translate");
  return {
    content: {
      player_settings: { ...defaultMatchingPlayerSettings(), n_rounds: DEBUG_ROUNDS },
      base: {
        ...newCardsBaseContent("Translate", "Chalkboard"),
        pairs: [...words.slice(0, 2), ...words].map(([left, right]) => [textCard(left), textCard(right)]),
      },
    },
  };
}

let current: DebugSettings | undefined;

/**
 * The nil id of any asset type gets the fixture.
 * Legacy behavior: entry/module/matching/play/src/debug.rs:116-125 (PB-T105-debug-second-url): called once per page; a
 * second player URL in the same page, also one with only another hash, is a crash (OnceCell::set). The running game stays.
 */
export function init(assetId: AssetId): void {
  unwrapOkJi(current === undefined ? { ok: true, value: undefined } : { ok: false, error: "debug settings are already set" });
  current = assetIdUuid(assetId) === NIL_UUID ? { data: fixture(), skipLoadJig: true, skipPlay: true } : DEFAULT_SETTINGS;
}

export function settings(): DebugSettings {
  return unwrapJi(current);
}
