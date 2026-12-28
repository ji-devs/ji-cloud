// One message of the chat: the AI's on the left beside its stars, the teacher's in blue on the right. What answers the
// message, or the file of the teacher, stands under its text (elements/src/entry/asset/ai-creator/chat.ts:330-436).
//
// Consumer: chat-entry.tsx, chat-view.tsx. Cases: chat-view.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { Sparkle } from "../../../../ui/ai-creator/sparkle";
import { hostAttrs } from "../../../../ui/host";
import { RichText } from "../edit/assess-review/rich-text";
import styles from "./message.module.css";

const STR_TYPING = "Typing";

export interface MessageProps {
  readonly sender: "ai" | "user";
  /** Text between ** is bold. */
  readonly text?: string;
  /** Three dots instead of a text. */
  readonly typing?: boolean;
  readonly children?: JSX.Element;
}

export function Message(props: MessageProps): JSX.Element {
  const root = hostAttrs("AiCreatorMessage", styles["host"], () => ({ "data-slot": "messages" }));
  return (
    <span {...root} data-sender={props.sender}>
      <Show when={props.sender === "ai"}>
        <div class={styles["avatar"]}>
          <Sparkle />
        </div>
      </Show>
      <div class={styles["body"]}>
        <Show
          when={props.typing === true}
          fallback={
            <Show when={(props.text ?? "") !== ""}>
              <div data-testid="aiBoundary.bubble" class={styles["bubble"]} dir="auto">
                <RichText text={props.text ?? ""} />
              </div>
            </Show>
          }
        >
          <div data-testid="aiBoundary.typing" class={[styles["bubble"], styles["typing"]]} aria-label={STR_TYPING}>
            <span class={styles["dot"]} />
            <span class={[styles["dot"], styles["second"]]} />
            <span class={[styles["dot"], styles["third"]]} />
          </div>
        </Show>
        {props.children}
      </div>
    </span>
  );
}
