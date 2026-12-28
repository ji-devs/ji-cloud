// The question at the top of the board, for an activity without a sticker for it.
//
// Owns: elements/src/module/find-answer/question-banner.ts. Consumers: ./playing.tsx.
// Cases: playing.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../../../ui/host";
import styles from "./question-banner.module.css";

export function QuestionBanner(props: { readonly children: JSX.Element; readonly host?: HostProps | undefined }): JSX.Element {
  const root = hostAttrs("QuestionBanner", styles["host"], () => props.host);
  return (
    <span {...root} data-testid="findAnswer.questionBanner">
      <section class={styles["section"]} dir="auto">
        {props.children}
      </section>
    </span>
  );
}
