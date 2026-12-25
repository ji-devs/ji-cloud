// The content of a JIG module's preview step, behind the player popup.
//
// Owns: elements/src/module/_common/edit/preview-body.ts. Consumers: preview.tsx. Cases: entry.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../ui/host";
import { ImgUi } from "../../../../../ui/img-ui/img-ui";
import styles from "./preview-body.module.css";

const STR_TITLE = "Like what you see?";
const STR_MESSAGE_1 = "To make changes, click back to any step.";
const STR_MESSAGE_2 = " If you are happy with your activity, click Done.";

export interface PreviewBodyProps {
  readonly actions?: JSX.Element;
  readonly popup?: JSX.Element;
  readonly host?: HostProps | undefined;
}

export function PreviewBody(props: PreviewBodyProps): JSX.Element {
  const root = hostAttrs("PreviewBody", styles["host"], () => props.host);
  return (
    <span {...root}>
      <ImgUi path="module/_common/edit/post-preview/splash.png" host={{ class: styles["splash"] }} />
      <div class={styles["title"]}>{STR_TITLE}</div>
      <div class={styles["message"]}>
        <p class={styles["line"]}>{STR_MESSAGE_1}</p>
        <p class={styles["line"]}>{STR_MESSAGE_2}</p>
      </div>
      <div class={styles["actions"]}>{props.actions}</div>
      {props.popup}
    </span>
  );
}
