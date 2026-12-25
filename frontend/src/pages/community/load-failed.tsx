// What stands in place of a community page that couldn't load. Consumers: router. Cases: router.test.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../lib/listen";
import { ButtonRect } from "../../ui/button-rect/button-rect";
import styles from "./load-failed.module.css";

const STR_FAILED = "We couldn’t load this page. Please check your connection and try again.";
const STR_TRY_AGAIN = "Try again";

export function LoadFailed(props: { readonly onRetry: () => void }): JSX.Element {
  return (
    <div class={styles["host"]} role="alert">
      <p class={styles["message"]}>{STR_FAILED}</p>
      <ButtonRect color="blue" kind="outline" host={{ ref: onCapture("click", () => props.onRetry()) }}>
        {STR_TRY_AGAIN}
      </ButtonRect>
    </div>
  );
}
