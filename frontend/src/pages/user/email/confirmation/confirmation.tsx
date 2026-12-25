// The page after a registration with an email address, at /user/send-email-confirmation/<email>: where the link was
// sent, and a way to send it again (frontend/apps/crates/entry/user/src/email/confirmation, elements/src/entry/user/
// email/pages/email-send.ts).
// Legacy behavior: any text in the URL is shown and posted as the address (PB-Q-user-auth-27).
// Legacy behavior: the loader was a child the element had no slot for, so nothing shows a running request
// (confirmation/dom.rs:15-17, PB-Q-user-auth-54).
// Consumers: pages/user/router.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { createAsyncLoader } from "../../../../lib/async-loader";
import { onCapture } from "../../../../lib/listen";
import { createMutable } from "../../../../lib/mutable";
import { routedOnCleanup } from "../../../../lib/routed";
import { ButtonRect } from "../../../../ui/button-rect/button-rect";
import { hostAttrs } from "../../../../ui/host";
import { error as toastError } from "../../../../ui/toasts/toasts";
import { AuthPage } from "../../auth-page";
import { STR_HELP } from "../../strings";
import { logError } from "../log-error";
import { ButtonEmailSend } from "./button-email-send";
import styles from "./confirmation.module.css";

const STR_TITLE = "Heads up! We sent an email to ";
const STR_SUBTITLE_1 = "Your verification link will only be valid for 1 hour.";
const STR_SUBTITLE_2 = "Please check your inbox and click the verification button.";
const STR_SUBTITLE_3 = "If you do not see an email from us, check your spam folder.";
const STR_DIDNT_RECEIVE = "Still nothing? ";
const STR_SEND_AGAIN = "Send again";
const STR_NOT_SENT = "We couldn’t send the email. Please try again in a moment.";
const STR_CONTACT_EMAIL = "info@jigzi.org";

const isSuccess = (status: number): boolean => status >= 200 && status < 300;

export function SendEmailConfirmationPage(props: { /** Read once. */ readonly email: string }): JSX.Element {
  const root = hostAttrs("SendEmailConfirmationPage", styles["host"], () => undefined);
  const { email } = props;
  const sent = createMutable(false);
  const loader = createAsyncLoader();
  // The task did not hold the page's state, so it ended with the page (confirmation/actions.rs:12-32).
  routedOnCleanup(loader.cancel);
  const resend = (): void =>
    loader.load(async (run, client) => {
      // The API answers 204 without a body, so only the status says that it worked.
      const { status } = await run(client.noAuthStatus("user.VerifyEmail", {}, { resend: { email } }));
      if (isSuccess(status)) sent.setNeq(true);
      else {
        logError();
        toastError(STR_NOT_SENT);
      }
    });
  return (
    <span {...root}>
      <AuthPage img="entry/user/side/confirm-email.webp">
        {/* Two spaces, the title's own and the template's (email-send.ts:64, PB-Q-user-auth-25). */}
        <div class={styles["title"]}>{`${STR_TITLE} ${email}`}</div>
        <div class={styles["subtitle"]}>
          {STR_SUBTITLE_1}
          <br />
          {STR_SUBTITLE_2}
          <br />
          {STR_SUBTITLE_3}
        </div>
        <Show
          when={sent.signal()}
          fallback={
            <p class={styles["send"]}>
              {STR_DIDNT_RECEIVE}
              <ButtonRect color="blue" kind="text" host={{ ref: onCapture("click", resend) }}>
                {STR_SEND_AGAIN}
              </ButtonRect>
            </p>
          }
        >
          <ButtonEmailSend host={{ class: styles["send"], ref: onCapture("click", resend) }} />
        </Show>
        <span data-component="FooterContact" class={styles["contact"]}>
          <p class={styles["contactText"]}>
            {STR_HELP}
            <ButtonRect color="blue" kind="text" href={`mailto:${STR_CONTACT_EMAIL}`}>
              {STR_CONTACT_EMAIL}
            </ButtonRect>
          </p>
        </span>
      </AuthPage>
    </span>
  );
}
