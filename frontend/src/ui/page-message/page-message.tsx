// What stands in place of a page that is not there or could not load, instead of nothing.
//
// Consumers: the routers of the page bundles. Cases: page-message.test.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../lib/listen";
import { ButtonRect } from "../button-rect/button-rect";
import styles from "./page-message.module.css";

const STR_NOT_FOUND = "We can’t find this page";
const STR_NOT_FOUND_MESSAGE = "The link may be mistyped or damaged.";
const STR_HOME = "Go to the home page";
const STR_FAILED = "We couldn’t load this page";
const STR_FAILED_MESSAGE = "Please check your connection and try again.";
const STR_TRY_AGAIN = "Try again";

function PageMessage(props: { readonly title: string; readonly message: string; readonly button: JSX.Element }): JSX.Element {
  return (
    <div class={styles["host"]} role="alert">
      <h1 class={styles["title"]}>{props.title}</h1>
      <p class={styles["message"]}>{props.message}</p>
      {props.button}
    </div>
  );
}

/** The address is no page. */
export function PageNotFound(): JSX.Element {
  return (
    <PageMessage
      title={STR_NOT_FOUND}
      message={STR_NOT_FOUND_MESSAGE}
      button={
        <ButtonRect color="red" size="regular" href="/">
          {STR_HOME}
        </ButtonRect>
      }
    />
  );
}

export function PageFailed(props: { readonly onRetry: () => void }): JSX.Element {
  return (
    <PageMessage
      title={STR_FAILED}
      message={STR_FAILED_MESSAGE}
      button={
        <ButtonRect color="red" size="regular" host={{ ref: onCapture("click", () => props.onRetry()) }}>
          {STR_TRY_AGAIN}
        </ButtonRect>
      }
    />
  );
}
