// The page of the link in the confirmation email, at /user/verify-email/<token>: it verifies the token, keeps the
// session and goes on to registration (frontend/apps/crates/entry/user/src/email/verify).
// The token is posted again each time the page is shown, also after the browser's Back; then the page says that it
// was used.
// Consumers: pages/user/router.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { createAsyncLoader } from "../../../../lib/async-loader";
import { createMutable } from "../../../../lib/mutable";
import { routedOnCleanup } from "../../../../lib/routed";
import { goToUrl, routeToString } from "../../../../lib/routes";
import { saveCsrfToken } from "../../../../lib/storage";
import { LinkFailed } from "../../link-failed";
import { logError } from "../log-error";

const STR_FAILED_TITLE = "This link didn’t work";
const STR_FAILED = "It may be too old, or you may have used it already. Log in to go on. If you’re not online, check your internet and open the link again.";

export function VerifyEmailPage(props: { /** Read once. */ readonly token: string }): JSX.Element {
  const { token } = props;
  // `.future`: the task ends with the page.
  const task = createAsyncLoader();
  const isFailed = createMutable(false);
  routedOnCleanup(task.cancel);
  task.load(async (run, client) => {
    // Without the usual way to the login page after a 401, which would not say why.
    const { result: answer } = await run(client.noAuthWithCredentialsStatus("user.VerifyEmail", {}, { verify: { token } }));
    if (!answer.ok || answer.value === null) {
      logError();
      isFailed.set(true);
      return;
    }
    saveCsrfToken(answer.value.csrf);
    goToUrl(routeToString({ User: { ContinueRegistration: null } }));
  });
  return (
    <span>
      <Show when={isFailed.signal()}>
        <LinkFailed title={STR_FAILED_TITLE} message={STR_FAILED} />
      </Show>
    </span>
  );
}
