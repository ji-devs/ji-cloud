// What a match of the password strength estimate holds (zxcvbn crate 2.2.1, src/matching/patterns.rs): only what the
// scoring reads. Consumers: match.ts, score.ts.

export type Pattern =
  | {
      readonly kind: "dictionary";
      /** The word's place in its list, from 1. */
      readonly rank: number;
      readonly reversed: boolean;
      /** The l33t characters that were replaced to find the word, or null for a plain match. */
      readonly substitutions: ReadonlyMap<string, string> | null;
    }
  | { readonly kind: "spatial"; readonly graph: GraphName; readonly turns: number; readonly shiftedCount: number }
  | { readonly kind: "repeat"; readonly baseGuesses: bigint; readonly repeatCount: number }
  | { readonly kind: "sequence"; readonly ascending: boolean }
  | { readonly kind: "recentYear" }
  | { readonly kind: "date"; readonly separator: string; readonly year: number }
  | { readonly kind: "bruteforce" };

export type GraphName = "qwerty" | "dvorak" | "keypad" | "macKeypad";

/** A guessable part of the password: its characters `i` to `j`, both included. */
export interface Match {
  readonly i: number;
  readonly j: number;
  /** One entry per character (a Unicode code point). */
  readonly token: readonly string[];
  readonly pattern: Pattern;
}
