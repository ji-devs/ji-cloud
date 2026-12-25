// Say Something shows nothing of its own (entry/module/legacy/play/src/base/activities/say_something/dom.rs).
// Consumers: ../activities.tsx.
import type { JSX } from "@solidjs/web";
import styles from "../../styles.module.css";

export function SaySomethingView(): JSX.Element {
  return <div class={[styles["fullStage"], styles["noPointer"]]} data-testid="legacy.saySomething" />;
}
