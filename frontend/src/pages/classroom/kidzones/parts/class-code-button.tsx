// The code of a class, which a click copies (frontend/apps/crates/entry/classroom/src/kidzones/dom.rs:405-418).
// Consumers: class-card, class-page, live-window. Cases: ../kidzones.test.tsx.
import type { JSX } from "@solidjs/web";
import type { ClassSummary } from "../../../../contract/index";
import { onCapture } from "../../../../lib/listen";
import { classCodeText } from "../../../../ui/kidzone/cards";
import { copyCode } from "../actions";
import styles from "../kidzones.module.css";
import type { KidZonesState } from "../state";
import { Icon } from "./icon";

export function ClassCodeButton(props: { state: KidZonesState; classroom: ClassSummary }): JSX.Element {
  const code = (): string => classCodeText(props.classroom.code);
  return (
    <button class={styles["code"]} type="button" aria-label={`Copy class code ${code()}`} ref={onCapture("click", () => copyCode(props.state, props.classroom))}>
      {code()}
      <Icon name="fa-light fa-copy" />
    </button>
  );
}
