// The settings of Matching and Card Quiz as they are edited: the cards of a round, the sides, the rounds and the time limit.
//
// Owns: entry/module/{matching,card-quiz}/edit/src/settings/state.rs, which differ only in the content's type, and Extra of
// their state.rs. The random source is the page's, or a test's.
// Consumers: ./sidebar/state.ts, module/kinds/{matching,card-quiz}/edit/settings.
// Cases: state.test.ts.
import type { CardsBaseContent } from "../../../../../../contract/index";
import { unwrapJi } from "../../../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import { random as pageRandom, type Random } from "../../../../../../lib/random";

/** PlayerSettings of matching.rs and card_quiz.rs. */
export interface RoundsPlayerSettings {
  n_choices: number;
  swap: boolean;
  n_rounds: number;
  time_limit: number | null;
}

/** ModuleData of matching.rs and card_quiz.rs. */
export interface RoundsRawData {
  content: { base: CardsBaseContent; player_settings: RoundsPlayerSettings } | null;
}

export interface Settings {
  readonly random: Random;
  readonly nChoices: Mutable<number>;
  readonly swap: Mutable<boolean>;
  readonly nRounds: Mutable<number>;
  /** Minutes; kept while the limit is off. */
  readonly timeLimit: Mutable<number>;
  readonly hasTimeLimit: Mutable<boolean>;
}

/** Extra. */
export interface RoundsExtra {
  readonly settings: Settings;
}

/** Extra::new. `defaultTimeLimit` is the kind's DEFAULT_TIME_LIMIT. */
export function createRoundsExtra(raw: RoundsRawData, defaultTimeLimit: number, random: Random = pageRandom): RoundsExtra {
  const { n_choices, swap, n_rounds, time_limit } = unwrapJi(raw.content).player_settings;
  return {
    settings: {
      random,
      nChoices: createMutable(n_choices),
      swap: createMutable(swap),
      nRounds: createMutable(n_rounds),
      timeLimit: createMutable(time_limit ?? defaultTimeLimit),
      hasTimeLimit: createMutable(time_limit !== null),
    },
  };
}
