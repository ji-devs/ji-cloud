// What the login page's buttons do (frontend/apps/crates/entry/user/src/login/actions.rs).
// Cases: ../router.test.tsx.
import { completeLogin, createBrowserAuthEnv } from "../../../lib/auth";
import { goToUrl, routeToString } from "../../../lib/routes";
import { saveCsrfToken } from "../../../lib/storage";
import { redirect } from "../oauth/actions";
import { oAuthUserProfileToRoute } from "../oauth/profile";
import type { LoginState } from "./state";

const STR_INVALID_COMBINATION = "Invalid email or password combination";
const STR_NOT_LOGGED_IN = "We couldn’t log you in. Please check your connection and try again.";
const STR_NO_PASSWORD = "Please enter your password";

export function signinEmail(state: LoginState): void {
  state.triedToSubmit.set(true);
  state.email.recheck();
  state.passwordError.set(state.password.get() === "" ? STR_NO_PASSWORD : null);
  if (!state.email.emailAcceptable() || state.password.get() === "") return;
  state.endsWithPage.set(false);
  state.loader.load(async (step, client) => {
    const { result, status } = await step(client.withBasicTokenStatus(state.email.getValue(), state.password.get(), "session.Create", {}));
    if (!result.ok) {
      // No answer, an answer nobody can read, or a server that failed.
      if (status < 400 || status >= 500) {
        state.passwordError.set(STR_NOT_LOGGED_IN);
        return;
      }
      // Every other failure reads as a wrong password.
      state.email.setError(STR_INVALID_COMBINATION);
      state.passwordError.set(STR_INVALID_COMBINATION);
      return;
    }
    if ("login" in result.value) {
      completeLogin(createBrowserAuthEnv(), result.value.login.csrf);
      return;
    }
    const { csrf, oauth_profile: profile, needs_email_verification: needsVerification } = result.value.register;
    saveCsrfToken(csrf);
    if (needsVerification === true) goToUrl(routeToString({ User: { SendEmailConfirmation: state.email.getValue() } }));
    else goToUrl(routeToString({ User: { ContinueRegistration: profile == null ? null : oAuthUserProfileToRoute(profile) } }));
  });
}

export function signinGoogle(state: LoginState): void {
  state.endsWithPage.set(true);
  state.loader.load((step, client) => redirect(step, client, createBrowserAuthEnv().assign, "google", "login"));
}

export function goRegister(): void {
  goToUrl(routeToString({ User: { Register: { login_before_register: false } } }));
}
