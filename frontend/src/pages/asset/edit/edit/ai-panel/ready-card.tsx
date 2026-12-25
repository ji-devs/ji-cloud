// The AI Creator made the JIG's modules (elements/src/entry/asset/ai-creator/ready.ts). Consumer: ai-panel.tsx.
import type { JSX } from "@solidjs/web";
import { ButtonRect } from "../../../../../ui/button-rect/button-rect";
import { hostAttrs } from "../../../../../ui/host";
import { ImgUi } from "../../../../../ui/img-ui/img-ui";
import styles from "./ready-card.module.css";

const STR_TITLE = "Your JIG is ready!";
const STR_BODY = "Open any activity on the left to change its look, or add more of your own, like a video to start with.";
const STR_PREVIEW = "Preview JIG";
const STR_ADD = "Add more activities";

export interface ReadyCardProps {
  readonly onPreview: () => void;
  readonly onAddMore: () => void;
}

export function ReadyCard(props: ReadyCardProps): JSX.Element {
  const root = hostAttrs("AiCreatorReady", styles["host"], () => ({ "data-slot": "single" }));
  return (
    <span {...root}>
      <ImgUi path="entry/jig/jiggling/yellow/face-small.png" host={{ class: styles["image"] }} />
      <h1 class={styles["title"]} role="status">
        {STR_TITLE}
      </h1>
      <p class={styles["body"]}>{STR_BODY}</p>
      <div class={styles["actions"]}>
        <ButtonRect color="red" host={{ onClick: () => props.onPreview() }}>
          {STR_PREVIEW}
        </ButtonRect>
        <ButtonRect color="blue" kind="outline" host={{ onClick: () => props.onAddMore() }}>
          {STR_ADD}
        </ButtonRect>
      </div>
    </span>
  );
}
