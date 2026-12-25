// The email field of the login, register and reset forms: its trimmed value and its error
// (frontend/apps/crates/entry/user/src/email_handler.rs).
// Cases: email-handler.test.ts.
import { createMutable } from "../../lib/mutable";
import { trim } from "../../lib/trim";

const STR_EMAIL_INVALID = "Invalid email";
const STR_EMAIL_EMPTY = "Email address can't be empty";

export interface EmailHandler {
  /** The trimmed value now. */
  getValue(): string;
  /** The error now is from the last update or setError; whether to show it is the page's decision. */
  error(): string | null;
  /** Checks the value, not the stored error: a setError does not make an email unacceptable. */
  emailAcceptable(): boolean;
  /** The reactive read of emailAcceptable. */
  emailAcceptableSignal(): boolean;
  /** Trims and stores the value and recomputes the error, which drops one from setError. */
  updateValue(value: string): void;
  setError(error: string): void;
  /** Drops an error from setError: a new try starts. */
  recheck(): void;
}

export function createEmailHandler(): EmailHandler {
  const value = createMutable("");
  const error = createMutable<string | null>(getError(""));
  return {
    getValue: value.get,
    error: error.signal,
    emailAcceptable: () => getError(value.get()) === null,
    emailAcceptableSignal: () => getError(value.signal()) === null,
    updateValue: (next) => {
      value.set(trim(next));
      error.set(getError(value.get()));
    },
    setError: error.set,
    recheck: () => error.set(getError(value.get())),
  };
}

function getError(email: string): string | null {
  if (email === "") return STR_EMAIL_EMPTY;
  return validEmail(email) ? null : STR_EMAIL_INVALID;
}

/** Something before the @ and a site with a dot after it. The email that is sent there is the real check. */
export function validEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(email);
}
