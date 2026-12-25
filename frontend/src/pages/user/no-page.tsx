// What an address under /user that is no page shows, instead of nothing. Consumers: pages/user/router.tsx.
import type { JSX } from "@solidjs/web";
import { ButtonRect } from "../../ui/button-rect/button-rect";
import { AuthPage } from "./auth-page";
import styles from "./link-failed.module.css";

const STR_TITLE = "We can’t find this page";
const STR_MESSAGE = "The link may be mistyped or damaged.";
const STR_HOME = "Go to the home page";

export function NoPage(): JSX.Element {
  return (
    <AuthPage img="entry/user/side/main.webp">
      <h1 class={styles["title"]}>{STR_TITLE}</h1>
      <p class={styles["message"]}>{STR_MESSAGE}</p>
      <ButtonRect color="red" size="regular" href="/">
        {STR_HOME}
      </ButtonRect>
    </AuthPage>
  );
}
