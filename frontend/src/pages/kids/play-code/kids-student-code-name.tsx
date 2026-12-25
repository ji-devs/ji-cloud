// The layout of the name screen; every control is the caller's (elements/src/entry/kids/student-code/name.ts).
// Consumers: play-code.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../ui/host";
import { ImgUi } from "../../../ui/img-ui/img-ui";
import styles from "./kids-student-code-name.module.css";

const STR_YOUR_NAME = "Your name השם שלך";

export interface KidsStudentCodeNameProps {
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
        </header>
        <div class={styles["center"]}>
          <h1 class={styles["title"]}>{STR_YOUR_NAME}</h1>
          {props.input}
          {props.clear}
          {props.play}
        </div>
      </main>
    </span>
  );
}
