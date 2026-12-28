// The layout of the name screen; every control is the caller's (elements/src/entry/kids/student-code/name.ts).
// Consumers: play-code.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../../lib/listen";
import { hostAttrs, type HostProps } from "../../../ui/host";
import { ImgUi } from "../../../ui/img-ui/img-ui";
import styles from "./kids-student-code-name.module.css";

const STR_YOUR_NAME = "Your name השם שלך";

export interface KidsStudentCodeNameProps {
  /** "Different code", in the bar. */
  readonly back?: JSX.Element;
  /** Enter in the field. */
  readonly onSubmit: (event: Event) => void;
  readonly input?: JSX.Element;
  readonly clear?: JSX.Element;
  readonly play?: JSX.Element;
  readonly host?: HostProps;
}

export function KidsStudentCodeName(props: KidsStudentCodeNameProps): JSX.Element {
  const root = hostAttrs("KidsStudentCodeName", styles["host"], () => props.host);
  return (
    <span {...root}>
      <main class={styles["main"]}>
        <header class={styles["header"]}>
          <ImgUi path="core/page-header/logo.svg" />
          {props.back}
        </header>
        <form class={styles["center"]} ref={onCapture("submit", (event) => props.onSubmit(event), { passive: false })}>
          <h1 class={styles["title"]}>{STR_YOUR_NAME}</h1>
          {props.input}
          {props.clear}
          {props.play}
        </form>
      </main>
    </span>
  );
}
