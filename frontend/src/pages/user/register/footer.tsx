// "Already have an account? Log in" below the registration form (frontend/apps/crates/entry/user/src/register/
// components/footer.rs, elements/src/entry/user/register/footer.ts).
// Consumers: the pages of the registration.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../../lib/listen";
import { loginRoute } from "../../../lib/return-page";
import { goToUrl, routeToString } from "../../../lib/routes";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { hostAttrs } from "../../../ui/host";
import styles from "./footer.module.css";

const STR_ACCOUNT = "Already have an account?";
const STR_LOGIN = "Log in";

function goLogin(): void {
  goToUrl(routeToString(loginRoute()));
}

export function RegisterFooter(): JSX.Element {
  const root = hostAttrs("RegisterFooter", styles["host"], () => undefined);
  return (
    <span {...root}>
      <footer class={styles["footer"]}>
        {STR_ACCOUNT}{" "}
        <ButtonRect kind="text" color="blue" host={{ ref: onCapture("click", goLogin) }}>
          {STR_LOGIN}
        </ButtonRect>
      </footer>
    </span>
  );
}
