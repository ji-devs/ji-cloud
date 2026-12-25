// One bubble of the chat (the element of the same name in elements/src/entry/admin/images/meta/sections/ai-edit-parts.ts):
// its text, the thumbnails it made, grey lines, and buttons. Consumer: messages.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { hostAttrs } from "../../../../../../ui/host";
import styles from "./image-ai-edit-bubble.module.css";
import { Working } from "./working";

export interface ImageAiEditBubbleProps {
  kind: "admin" | "assistant" | "error";
  text: string;
  /** The text stands beside the assistant's moving mark. */
  busy?: boolean | undefined;
  /** Pictures with data-slot="results". */
  results?: JSX.Element;
  lines?: JSX.Element;
  actions?: JSX.Element;
}

export function ImageAiEditBubble(props: ImageAiEditBubbleProps): JSX.Element {
  const root = hostAttrs("ImageAiEditBubble", styles["host"], () => ({ "data-slot": "messages", "data-testid": "aiBoundary.workspaceBubble" }));
  return (
    <span {...root} data-kind={props.kind}>
      <div class={styles["bubble"]}>
        <Show when={props.busy === true} fallback={<div class={styles["text"]}>{props.text}</div>}>
          <div class={styles["thinking"]} role="status">
            <Working><span class={styles["label"]}>{props.text}</span></Working>
          </div>
        </Show>
        <div class={styles["results"]}>{props.results}</div>
        <div class={styles["lines"]}>{props.lines}</div>
        <div class={styles["actions"]}>{props.actions}</div>
      </div>
    </span>
  );
}
