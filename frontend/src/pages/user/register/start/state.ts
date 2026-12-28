// The state of the first registration page and what its buttons do
// (frontend/apps/crates/entry/user/src/register/pages/start/{state,actions}.rs).
import { createAsyncLoader, type AsyncLoader } from "../../../../lib/async-loader";
import { createBrowserAuthEnv } from "../../../../lib/auth";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { goToUrl, routeToString } from "../../../../lib/routes";
import { error as toastError } from "../../../../ui/toasts/toasts";
import { createEmailHandler, type EmailHandler } from "../../email-handler";
import { redirect } from "../../oauth/actions";
import { createPasswordHandler, type PasswordHandler } from "../../password-handler";

const STR_EMAIL_IN_USE = "An account is already set up with this email address";
const STR_EMAIL_INVALID = "Invalid email";
const STR_ERROR = "We couldn’t sign you up. Please check your connection and try again.";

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
  state.email.recheck();
  const email = state.email.getValue();
  const password = state.password.getValue();
  if (!state.password.passwordAcceptable() || !state.email.emailAcceptable()) return;
  state.endsWithPage.set(false);
  state.loader.load(async (run, client) => {
    const { result, status } = await run(client.noAuthStatus("user.Create", {}, { email, password }));
    if (result.ok) {
      goToUrl(routeToString({ User: { SendEmailConfirmation: email } }));
    } else if (status === 409) state.email.setError(STR_EMAIL_IN_USE);
    else if (status === 400) state.email.setError(STR_EMAIL_INVALID);
    else toastError(STR_ERROR);
  });
}

export function registerGoogle(state: RegisterStartState): void {
  state.endsWithPage.set(true);
  state.loader.load((run, client) => redirect(run, client, createBrowserAuthEnv().assign, "google", "register"));
}
