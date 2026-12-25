// What a link or a sign-in that did not work shows, instead of an empty page.
//
// Consumers: the page of the confirmation email, the page Google comes back to. Cases: router.test.tsx.
import type { JSX } from "@solidjs/web";
import { ButtonRect } from "../../ui/button-rect/button-rect";
import { AuthPage } from "./auth-page";
import { loginRoute } from "../../lib/return-page";
import { routeToString } from "../../lib/routes";
import styles from "./link-failed.module.css";

const STR_LOGIN = "Go to login";

export function LinkFailed(props: { readonly title: string; readonly message: string }): JSX.Element {
  return (
    <AuthPage img="entry/user/side/main.webp">
      <h1 class={styles["title"]}>{props.title}</h1>
      <p class={styles["message"]}>{props.message}</p>
      <ButtonRect color="red" size="regular" href={routeToString(loginRoute())}>
        {STR_LOGIN}
      </ButtonRect>
    </AuthPage>
  );
}
