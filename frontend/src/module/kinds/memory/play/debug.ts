// The debug fixture of the Memory player: a fixed board on the nil asset, without any request for a JIG.
//
// Owns: entry/module/memory/play/src/debug.rs and get_debug_pairs of its config.rs. External contract: the URL
// /module/memory/play/jig/00000000-0000-0000-0000-000000000000/<module id>, which the browser tests open.
// Consumers: index.ts, base/state.ts. Cases: debug.test.ts.
import type { AssetId, CardContent, CardPair, CardsMode } from "../../../../contract/index";
import { assetIdUuid } from "../../../../lib/asset-id";
import { unwrapJi, unwrapOkJi } from "../../../../lib/crash";
import { newCardsBaseContent } from "../../../../lib/module-body/cards";
import { defaultMemoryPlayerSettings } from "../../../../lib/module-body/memory";
import type { RawData } from "../body";

export interface DebugSettings {
  readonly data?: RawData;
  readonly skipLoadJig: boolean;
  /** Keeps the cards in order. The pairs are shuffled all the same. */
  readonly noShuffle: boolean;
  /** No code reads it. */
  readonly ending: boolean;
}

const NIL_UUID = "00000000-0000-0000-0000-000000000000";
const DEBUG_PAIR_COUNT = 3;

const DEFAULT_SETTINGS: DebugSettings = { skipLoadJig: false, noShuffle: false, ending: false };

export function getDebugPairs(mode: CardsMode, count: number): [string, string][] {
  switch (mode) {
    case "Duplicate":
    case "Lettering":
      return Array.from({ length: count }, () => ["hello", "world"]);
    case "WordsAndImages":
      return [["hello", ""]];
    case "Images":
      return [["", ""]];
    default:
      return [["hello", "world"]];
  }
}

/** The cards of the debug pairs in a mode; the picture cards are empty. */
export function debugCardPairs(mode: CardsMode, count: number): CardPair[] {
  const text = (word: string): CardContent => ({ Text: word });
  const noImage: CardContent = { Image: null };
  return getDebugPairs(mode, count).map(([first, second]) => [
    { audio: null, card_content: mode === "Images" ? noImage : text(first) },
    { audio: null, card_content: mode === "Images" || mode === "WordsAndImages" ? noImage : text(second) },
  ]);
}

function fixture(): DebugSettings {
  const mode: CardsMode = "Lettering";
  return {
    data: {
      content: {
        player_settings: defaultMemoryPlayerSettings(),
        base: { ...newCardsBaseContent(mode, "Chalkboard"), pairs: debugCardPairs(mode, DEBUG_PAIR_COUNT) },
      },
    },
    skipLoadJig: true,
    noShuffle: true,
    ending: true,
  };
}

let current: DebugSettings | undefined;

/**
 * The nil id of any asset type gets the fixture.
 * Legacy behavior: entry/module/memory/play/src/debug.rs:115-124 (PB-T105-debug-second-url): called once per page; a
 * second player URL in the same page, also one with only another hash, is a crash (OnceCell::set). The running game stays.
 */
export function init(assetId: AssetId): void {
  unwrapOkJi(current === undefined ? { ok: true, value: undefined } : { ok: false, error: "debug settings are already set" });
  current = assetIdUuid(assetId) === NIL_UUID ? fixture() : DEFAULT_SETTINGS;
}

export function settings(): DebugSettings {
  return unwrapJi(current);
}
