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
  /** The ref of the box around the fields: Enter in one of them. */
  readonly onEnter: (fields: Element) => void;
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
          <div class={styles["fields"]} ref={props.onEnter}>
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
