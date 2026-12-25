// The state of the first registration page and what its buttons do
// (frontend/apps/crates/entry/user/src/register/pages/start/{state,actions}.rs).
import { createAsyncLoader, type AsyncLoader } from "../../../../lib/async-loader";
import { createBrowserAuthEnv } from "../../../../lib/auth";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { goToUrl, routeToString } from "../../../../lib/routes";
import { createEmailHandler, type EmailHandler } from "../../email-handler";
import { redirect } from "../../oauth/actions";
import { createPasswordHandler, type PasswordHandler } from "../../password-handler";

const STR_EMAIL_IN_USE = "An account is already set up with this email address";
const STR_ERROR = "Error signing up";

export interface RegisterStartState {
  readonly loader: AsyncLoader;
  readonly email: EmailHandler;
  readonly password: PasswordHandler;
  readonly triedToSubmit: Mutable<boolean>;
  /** The running task does not hold the page's state, so it ends with the page (registerGoogle). */
  readonly endsWithPage: Mutable<boolean>;
}

export function createRegisterStartState(): RegisterStartState {
  return {
    loader: createAsyncLoader(),
    email: createEmailHandler(),
    password: createPasswordHandler(),
    triedToSubmit: createMutable(false),
    endsWithPage: createMutable(false),
  };
}

/** show_email_error_signal and show_password_error_signal: the field's error once a submit was tried. */
export function shownError(state: RegisterStartState, field: "email" | "password"): string | null {
  return state.triedToSubmit.signal() ? state[field].error() : null;
}

export function registerEmail(state: RegisterStartState): void {
  state.triedToSubmit.set(true);
  const email = state.email.getValue();
  const password = state.password.getValue();
  // An error of the server on the password also holds back the next try, until the password changes.
  if (!state.password.passwordAcceptable() || !state.email.emailAcceptable()) return;
  state.endsWithPage.set(false);
  state.loader.load(async (run, client) => {
    const { result, status } = await run(client.noAuthStatus("user.Create", {}, { email, password }));
    if (result.ok) {
      // Legacy behavior: the address goes into the path as it is, so one with a slash leads to an empty page
      // (start/actions.rs:42-45, PB-Q-user-auth-24).
      goToUrl(routeToString({ User: { SendEmailConfirmation: email } }));
    } else if (status === 409) state.email.setError(STR_EMAIL_IN_USE);
    else {
      state.email.setError(STR_ERROR);
      state.password.setError(STR_ERROR);
    }
  });
}

export function registerGoogle(state: RegisterStartState): void {
  state.endsWithPage.set(true);
  state.loader.load((run, client) => redirect(run, client, createBrowserAuthEnv().assign, "google", "register"));
}
