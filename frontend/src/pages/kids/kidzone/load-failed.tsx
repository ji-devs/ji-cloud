// A list that could not be loaded, with "Try again" (frontend/apps/crates/entry/kids/src/kidzone/home.rs:643-660).
// Consumers: home-screen. Cases: home.test.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../../lib/listen";
import styles from "./styles.module.css";

const STR_FAILED = "That didn’t work. Check the internet and try again.";
const STR_TRY_AGAIN = "Try again";

export function LoadFailed(props: { readonly onRetry: () => void }): JSX.Element {
  return (
    <div class={styles["message"]} role="alert">
      <p>{STR_FAILED}</p>
      <button class={styles["button"]} type="button" ref={onCapture("click", () => props.onRetry())}>
        {STR_TRY_AGAIN}
      </button>
    </div>
  );
}
