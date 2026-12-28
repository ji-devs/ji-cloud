// The green box after the confirmation email was sent again; a click sends another one. It is no button for a screen
// reader (elements/src/entry/user/email/buttons/email-send.ts). Consumers: SendEmailConfirmationPage.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import { ImgUi } from "../../../../ui/img-ui/img-ui";
import styles from "./button-email-send.module.css";

const STR_SENT = "We have just sent you another email";

export function ButtonEmailSend(props: { readonly host?: HostProps }): JSX.Element {
  const root = hostAttrs("ButtonEmailSend", styles["host"], () => props.host);
  return (
    <span {...root}>
      <div class={styles["wrapper"]}>
        <span class={styles["label"]}>
          <ImgUi path="entry/user/email-sent.svg" host={{ class: styles["image"] }} />
          {STR_SENT}
        </span>
      </div>
    </span>
  );
}
