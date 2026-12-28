// The "Student Code" tab under the home page's header (elements/src/core/page-header/page-header-student-code.ts).
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import { ImgUi } from "../img-ui/img-ui";
import styles from "./page-header-student-code.module.css";

const STR_STUDENT_CODE = "Student Code";

export function PageHeaderStudentCode(props: { readonly host?: HostProps }): JSX.Element {
  const root = hostAttrs("PageHeaderStudentCode", styles["host"], () => props.host);
  return (
    <span {...root}>
      <a class={styles["link"]} href="/kids">
        <div class={styles["imgWrapper"]}>
          <ImgUi path="core/page-header/kids.svg" />
        </div>
        <span class={styles["overlay"]}>{STR_STUDENT_CODE}</span>
      </a>
    </span>
  );
}
