// The way back in the blue band (frontend/apps/crates/entry/classroom/src/kidzones/dom.rs:70-76).
// Consumers: class-list, class-page. Cases: ../kidzones.test.tsx.
import type { JSX } from "@solidjs/web";
import type { ClassroomRoute } from "../../../../contract/index";
import { linkProps } from "../../../../lib/routes";
import styles from "../kidzones.module.css";
import { Icon } from "./icon";

export interface BackLinkProps {
  /** Read once. */
  route: ClassroomRoute;
  label: string;
}

export function BackLink(props: BackLinkProps): JSX.Element {
  return (
    <a class={styles["back"]} {...linkProps({ Classroom: props.route })}>
      <Icon name="fa-solid fa-angle-left" />
      {props.label}
    </a>
  );
}
