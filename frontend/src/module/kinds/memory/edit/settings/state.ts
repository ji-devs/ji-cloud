// Memory's own settings as they are edited: the time limit and how many pairs a play shows.
//
// Owns: entry/module/memory/edit/src/settings/state.rs, and Extra of entry/module/memory/edit/src/state.rs.
// Consumers: ./sidebar, ../state.ts.
// Cases: sidebar/actions.test.ts.
import { unwrapJi } from "../../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import type { CardsBase } from "../../../../groups/cards/edit/state";
import type { RawData } from "../../body";
import { DEFAULT_TIME_LIMIT } from "../../config";

export interface Settings {
  /** Minutes; kept while the limit is off. */
  readonly timeLimit: Mutable<number>;
  readonly hasTimeLimit: Mutable<boolean>;
  readonly showAllPairs: Mutable<boolean>;
  readonly pairsToDisplay: Mutable<number>;
}

/** Extra. */
export interface MemoryExtra {
  readonly settings: Settings;
}

export type Base = CardsBase<RawData, MemoryExtra>;

export function createMemoryExtra(raw: RawData): MemoryExtra {
  const { time_limit, pairs_to_display } = unwrapJi(raw.content).player_settings;
  return {
    settings: {
      timeLimit: createMutable(time_limit ?? DEFAULT_TIME_LIMIT),
      hasTimeLimit: createMutable(time_limit !== null),
      showAllPairs: createMutable(pairs_to_display === null),
      pairsToDisplay: createMutable(pairs_to_display ?? 0),
    },
  };
}
