// A student's character in a coloured ring (frontend/apps/crates/entry/kids/src/kidzone/dom.rs:16-21,321-332).
// Consumers: names-screen, password-screen. Cases: kidzone.test.tsx.
import type { JSX } from "@solidjs/web";
import type { StudentAtDoor } from "../../../contract/index";
import { index } from "../../../lib/crash";
import { characterUrl } from "../../../ui/kidzone/art";
import styles from "./styles.module.css";

/** There are five characters, so students who share one get different rings. */
const RINGS = ["#ffffff", "#fd7076", "#fed657", "#387af4", "#7ac38f", "#5662a3"];

export interface PortraitProps {
  /** The student's place in the class. */
  place: number;
  student: StudentAtDoor;
}

export function Portrait(props: PortraitProps): JSX.Element {
  return (
    <span class={styles["portrait"]} style={{ "--ring": index(RINGS, Math.floor(props.place / 5) % RINGS.length) }}>
      <img alt="" src={characterUrl(props.student.character)} />
    </span>
  );
}
