// The layout of the page after a publication (elements/src/entry/asset/edit/post-publish/post-publish.ts).
// Consumer: post-publish.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import { ImgUi } from "../../../../../../ui/img-ui/img-ui";
import styles from "./post-publish-page.module.css";

const STR_ACTION_HEADER = "What do you want to do next?";
const STR_HEADER_1 = "Your ";
const STR_HEADER_2 = " is live!";
const STR_ASSESS_REVIEW_LINE = "It's saved in My JIGs with all your other JIGs. You can edit it, or the question bank, any time.";
const SPLASH = "module/_common/edit/post-preview/splash.png";

export interface PostPublishPageProps {
  readonly assetName: string;
  /** Shows the card beside the picture, and a line under the message. */
  readonly assessReview: boolean;
  readonly card: JSX.Element;
  readonly actions: JSX.Element;
  readonly host?: HostProps | undefined;
}

export function PostPublishPage(props: PostPublishPageProps): JSX.Element {
  const root = hostAttrs("PostPublishPage", styles["host"], () => props.host);
  return (
    <span {...root} data-assess-review={props.assessReview}>
      <main class={styles["page"]}>
        <div class={styles["topSection"]}>
          <Show when={props.assessReview} fallback={<ImgUi path={SPLASH} />}>
            <div class={styles["splashRow"]}>
              <ImgUi path={SPLASH} />
              {props.card}
            </div>
          </Show>
          {/* The name is a text node of its own, so it is not kerned with the words around it. */}
          <div class={styles["message"]}>
            {STR_HEADER_1}
            {props.assetName}
            {STR_HEADER_2}
          </div>
          <Show when={props.assessReview}>
            <p class={styles["subMessage"]}>{STR_ASSESS_REVIEW_LINE}</p>
          </Show>
        </div>
        <div class={styles["bottomSection"]}>
          <h3 class={styles["actionHeader"]}>{STR_ACTION_HEADER}</h3>
          <div class={styles["actions"]}>{props.actions}</div>
        </div>
      </main>
    </span>
  );
}
