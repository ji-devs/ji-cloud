// The layout of the login page; every control is the caller's (elements/src/entry/user/login.ts).
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../ui/host";
import { OrDivider } from "../../../ui/or-divider/or-divider";
import { AuthPage } from "../auth-page";
import styles from "./user-login.module.css";

const STR_TITLE = "Login";
const STR_ACCOUNT = "Don't have an account yet?";

export interface UserLoginProps {
  readonly alert?: JSX.Element;
  readonly google?: JSX.Element;
  readonly email?: JSX.Element;
  readonly password?: JSX.Element;
  readonly passwordForgot?: JSX.Element;
  readonly submit?: JSX.Element;
  readonly register?: JSX.Element;
  readonly host?: HostProps;
}

export function UserLogin(props: UserLoginProps): JSX.Element {
  const root = hostAttrs("UserLogin", styles["host"], () => props.host);
  return (
    <span {...root}>
      <AuthPage img="entry/user/side/main.webp">
        {props.alert}
        <h1 class={styles["title"]}>{STR_TITLE}</h1>
        <div class={styles["insideWrapper"]}>
          {props.google}
          <OrDivider />
          {/* Legacy behavior: Enter in a field does nothing, because the fields have no form owner. The box is a <div>:
              a <form> would own them here (login.ts:118-124, PB-Q-user-auth-06). */}
          <div class={styles["fields"]}>
            {props.email}
            <div class={styles["spacer"]} />
            {props.password}
            {props.passwordForgot}
            {props.submit}
          </div>
        </div>
        <footer class={styles["footer"]}>
          {STR_ACCOUNT} {props.register}
        </footer>
      </AuthPage>
    </span>
  );
}
