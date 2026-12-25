// The strength of a password from 0 to 4: the estimate of the zxcvbn crate 2.2.1
// (src/lib.rs, src/time_estimates.rs; entry/user/src/password_handler.rs). The npm package of the same name gives other scores (it knows no 100-character
// limit and counts in floating point). Consumers: password-handler.ts. Cases: zxcvbn.test.ts.
import { matchesOf } from "./match";
import { guessesOf } from "./score";

/** Only the first characters count. */
const MAX_CHARS = 100;

const DELTA = 5n;
/** The guesses below which the score is 0, 1, 2 and 3. */
const SCORE_LIMITS: readonly bigint[] = [10n ** 3n, 10n ** 6n, 10n ** 8n, 10n ** 10n];

/** The guesses needed for a password that is not empty. */
export function passwordGuesses(password: string): bigint {
  const chars = [...password].slice(0, MAX_CHARS);
  return guessesOf(chars, matchesOf(chars));
}

export function passwordScore(password: string): number {
  const guesses = passwordGuesses(password);
  const score = SCORE_LIMITS.findIndex((limit) => guesses < limit + DELTA);
  return score < 0 ? SCORE_LIMITS.length : score;
}
