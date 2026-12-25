// The page of the link in the confirmation email, at /user/verify-email/<token>: it verifies the token, keeps the
// session and goes on to registration (frontend/apps/crates/entry/user/src/email/verify).
// Legacy behavior: a failure leaves the page empty for good (verify/actions.rs:31-39, PB-Q-user-auth-28), and the token is
// posted again each time the page is shown (PB-Q-user-auth-52).
// Consumers: pages/user/router.tsx.
import type { JSX } from "@solidjs/web";
import { createAsyncLoader } from "../../../../lib/async-loader";
import { routedOnCleanup } from "../../../../lib/routed";
import { goToUrl, routeToString } from "../../../../lib/routes";
import { saveCsrfToken } from "../../../../lib/storage";
import { logError } from "../log-error";

export function VerifyEmailPage(props: { /** Read once. */ readonly token: string }): JSX.Element {
  const { token } = props;
  // `.future`: the task ends with the page.
  const task = createAsyncLoader();
  routedOnCleanup(task.cancel);
  task.load(async (run, client) => {
    const answer = await run(client.noAuthWithCredentials("user.VerifyEmail", {}, { verify: { token } }));
    if (!answer.ok || answer.value === null) {
      logError();
      return;
    }
    saveCsrfToken(answer.value.csrf);
    goToUrl(routeToString({ User: { ContinueRegistration: null } }));
  });
  return <span />;
}
