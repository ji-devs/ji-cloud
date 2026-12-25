// The list of the questions in the sidebar.
//
// Owns: elements/src/module/find-answer/sidebar/question-container.ts. Consumers: ./step-3.tsx.
// Cases: step-3.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../../../ui/host";
import styles from "./question-container.module.css";

export function QuestionContainer(props: { readonly children: JSX.Element; readonly host?: HostProps | undefined }): JSX.Element {
  const root = hostAttrs("QuestionContainer", styles["host"], () => props.host);
  return (
    <span {...root} data-testid="findAnswer.questions">
      {props.children}
    </span>
  );
}
