// The login page's state (frontend/apps/crates/entry/user/src/login/state.rs).
import type { LoginQuery } from "../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { createEmailHandler, type EmailHandler } from "../email-handler";

export interface LoginState {
  readonly loader: AsyncLoader;
  readonly email: EmailHandler;
  readonly password: Mutable<string>;
  readonly passwordError: Mutable<string | null>;
  /** The open reset dialog, a new object for each press of the button: a press while it is open starts an empty one. */
  readonly resetPasswordPopup: Mutable<{ readonly open: true } | null>;
  readonly triedToSubmit: Mutable<boolean>;
  readonly basicTriedOauth: boolean;
  /** The running task does not hold the page's state, so it ends with the page (signin_google). */
  readonly endsWithPage: Mutable<boolean>;
}

export function createLoginState(query: Pick<LoginQuery, "basic_tried_oauth">): LoginState {
  return {
    loader: createAsyncLoader(),
    email: createEmailHandler(),
    password: createMutable(""),
    passwordError: createMutable<string | null>(null),
    resetPasswordPopup: createMutable<{ readonly open: true } | null>(null),
    triedToSubmit: createMutable(false),
    basicTriedOauth: query.basic_tried_oauth,
    endsWithPage: createMutable(false),
  };
}

/** show_email_error_signal: the email's error once a submit was tried. */
export function showEmailError(state: LoginState): string | null {
  return state.triedToSubmit.signal() ? state.email.error() : null;
}
