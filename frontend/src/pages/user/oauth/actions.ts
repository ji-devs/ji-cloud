// Google's sign-in: leaving for it, and the session made from the code it comes back with
// (frontend/apps/crates/entry/user/src/oauth/actions.rs). The old file also declared a function that opens the sign-in
// in a popup window; nothing called it (js/oauth.js).
// Consumers: the login page, registration, OauthPage.
import type { Client, GetOAuthUrlServiceKind, OauthData, OAuthUrlKind } from "../../../contract/index";
import type { Run } from "../../../lib/async-loader";
import { completeLogin, createBrowserAuthEnv } from "../../../lib/auth";
import { loginRoute } from "../../../lib/return-page";
import { goToUrl, routeToString } from "../../../lib/routes";
import { saveCsrfToken } from "../../../lib/storage";
import { error as toastError } from "../../../ui/toasts/toasts";
import { oAuthUserProfileToRoute } from "./profile";

const STR_NO_GOOGLE = "We couldn’t reach Google. Please check your connection and try again.";

/** Asks the API for the provider's URL and goes there, or says that it did not work. */
export async function redirect(
  run: Run,
  client: Pick<Client, "noAuth">,
  assign: (href: string) => void,
  serviceKind: GetOAuthUrlServiceKind,
  urlKind: OAuthUrlKind,
): Promise<void> {
  const answer = await run(client.noAuth("session.GetOAuthUrl", { get_o_auth_url_service_kind: serviceKind, o_auth_url_kind: urlKind }));
  if (answer.ok) assign(answer.value.url);
  else toastError(STR_NO_GOOGLE);
}

/** Makes a session from the code, then goes on to the site, to the email confirmation or to registration. */
export async function finalize(run: Run, client: Pick<Client, "noAuthWithCredentialsStatus">, data: OauthData, redirectKind: OAuthUrlKind, onFailed: () => void): Promise<void> {
  const { result, status } = await run(client.noAuthWithCredentialsStatus("session.CreateOAuth", {}, { google: { code: data.Google, redirect_kind: redirectKind } }));
  if (!result.ok) {
    if (status !== 409) {
      onFailed();
      return;
    }
    goToUrl(routeToString(loginRoute(true)));
    return;
  }
  if ("login" in result.value) {
    completeLogin(createBrowserAuthEnv(), result.value.login.csrf);
    return;
  }
  const { csrf, oauth_profile: profile, needs_email_verification: needsVerification } = result.value.register;
  saveCsrfToken(csrf);
  if (needsVerification === true) goToUrl(routeToString(profile == null ? loginRoute() : { User: { SendEmailConfirmation: profile.email } }));
  else goToUrl(routeToString({ User: { ContinueRegistration: profile == null ? null : oAuthUserProfileToRoute(profile) } }));
}
