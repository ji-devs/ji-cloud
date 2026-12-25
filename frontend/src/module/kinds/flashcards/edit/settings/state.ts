// The settings of Flashcards as they are edited: how a pair is shown, which card is face up, and how many pairs a play has.
//
// Owns: entry/module/flashcards/edit/src/settings/state.rs, and Extra of edit/src/state.rs.
// Consumers: ./main, ./sidebar, ../state.ts.
// Cases: sidebar/actions.test.ts.
import type { DisplayMode } from "../../../../../contract/index";
import { unwrapJi } from "../../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import type { CardsBase } from "../../../../groups/cards/edit/state";
import type { RawData } from "../../body";

export interface Settings {
  readonly displayMode: Mutable<DisplayMode>;
  readonly viewAll: Mutable<boolean>;
  /** The number of "show some", kept while all are shown. */
  readonly viewPairs: Mutable<number>;
  /** The first card of a pair is face up, not the second. */
  readonly swap: Mutable<boolean>;
}

/** Extra. */
export interface FlashcardsExtra {
  readonly settings: Settings;
}

export type Base = CardsBase<RawData, FlashcardsExtra>;

const DEFAULT_VIEW_PAIRS = 4;

/** Extra::new. */
export function createFlashcardsExtra(raw: RawData): FlashcardsExtra {
  const { display_mode, view_pairs, swap } = unwrapJi(raw.content).player_settings;
  return {
    settings: {
      displayMode: createMutable(display_mode),
      viewAll: createMutable(view_pairs === null),
      viewPairs: createMutable(view_pairs ?? DEFAULT_VIEW_PAIRS),
      swap: createMutable(swap),
    },
  };
}
