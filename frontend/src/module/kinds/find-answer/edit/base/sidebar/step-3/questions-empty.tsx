// What the sidebar shows while there is no question: a tip and the button for the first one.
//
// Owns: elements/src/module/find-answer/sidebar/questions-empty.ts; its label, imagePath and imageOffset have no caller.
// Consumers: ./step-3.tsx. Cases: step-3.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../../../ui/host";
import { STR_ADD_QUESTION } from "../../../strings";
import styles from "./questions-empty.module.css";

const STR_TIP = "Add and edit questions here";

export interface QuestionsEmptyProps {
  /** Above the text of the box. */
  readonly children: JSX.Element;
  readonly host?: HostProps | undefined;
}

export function QuestionsEmpty(props: QuestionsEmptyProps): JSX.Element {
  const root = hostAttrs("QuestionsEmpty", styles["host"], () => props.host);
  return (
    <span {...root} data-testid="findAnswer.questionsEmpty">
      <div class={styles["tip"]}>{STR_TIP}</div>
      <div class={styles["block"]}>
        {props.children}
        <p class={styles["text"]}>{STR_ADD_QUESTION}</p>
      </div>
    </span>
  );
}
