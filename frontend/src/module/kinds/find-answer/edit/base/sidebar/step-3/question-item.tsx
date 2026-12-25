// The card of one question: a line with its title and buttons, and under it the open question.
//
// Owns: elements/src/module/find-answer/sidebar/question.ts; its `tabbed` and `title` have no caller.
// Consumers: ./question.tsx. Cases: question.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../../../ui/host";
import styles from "./question-item.module.css";

export interface QuestionItemProps {
  /** The slots: the root of each carries its name in data-slot. */
  readonly toggle: JSX.Element;
  readonly reorder: JSX.Element;
  readonly title: JSX.Element;
  readonly editBtn: JSX.Element;
  readonly menu: JSX.Element;
  /** The body. */
  readonly children: JSX.Element;
  readonly host?: HostProps | undefined;
}

export function QuestionItem(props: QuestionItemProps): JSX.Element {
  const root = hostAttrs("QuestionItem", styles["host"], () => props.host);
  return (
    <span {...root} data-testid="findAnswer.question">
      {props.toggle}
      <div class={styles["header"]}>
        {props.reorder}
        <div class={styles["title"]}>{props.title}</div>
        <div class={styles["actions"]}>
          {props.editBtn}
          {props.menu}
        </div>
      </div>
      <div class={styles["body"]}>{props.children}</div>
    </span>
  );
}
