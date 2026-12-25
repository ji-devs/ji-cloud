// The new password of the registration and reset forms: its value, its error and its strength
// (frontend/apps/crates/entry/user/src/password_handler.rs).
// Cases: password-handler.test.ts.
import { createMutable } from "../../lib/mutable";
import { passwordScore } from "./zxcvbn/zxcvbn";

const STR_PASSWORD_SHORT = "Your password should be at least 6 characters";
const STR_PASSWORD_EMPTY = "Password can't be empty";

const MIN_BYTES = 6;

export type StrengthName = "none" | "weak" | "average" | "strong";

export interface PasswordHandler {
  /** The value now, untrimmed. */
  getValue(): string;
  /** The reactive read of the error of the last update or setError; whether to show it is the page's decision. */
  error(): string | null;
  /** Whether there is no error, also none from setError. */
  passwordAcceptable(): boolean;
  /** The reactive read of the strength. */
  strength(): StrengthName;
  /** Stores the value and recomputes the error, which drops one from setError, and the strength. */
  updateValue(value: string): void;
  setError(error: string): void;
}

export function createPasswordHandler(): PasswordHandler {
  let value = "";
  const error = createMutable<string | null>(errorOf(value));
  const strength = createMutable<StrengthName>(strengthOf(value));
  return {
    getValue: () => value,
    error: error.signal,
    passwordAcceptable: () => error.get() === null,
    strength: strength.signal,
    updateValue: (next) => {
      value = next;
      error.set(errorOf(value));
      strength.set(strengthOf(value));
    },
    setError: error.set,
  };
}

function errorOf(password: string): string | null {
  if (password === "") return STR_PASSWORD_EMPTY;
  // Legacy behavior: the length is in UTF-8 bytes, so three accented letters are enough (password_handler.rs:60,
  // PB-Q-user-auth-17).
  return new TextEncoder().encode(password).length < MIN_BYTES ? STR_PASSWORD_SHORT : null;
}

function strengthOf(password: string): StrengthName {
  if (password === "") return "none";
  const score = passwordScore(password);
  return score < 2 ? "weak" : score < 4 ? "average" : "strong";
}
