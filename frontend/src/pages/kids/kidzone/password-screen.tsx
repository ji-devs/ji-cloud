// "Hi Noa! Type your password" (frontend/apps/crates/entry/kids/src/kidzone/dom.rs:222-256).
// Consumers: kid-zone-page. Cases: kidzone.test.tsx.
import type { JSX } from "@solidjs/web";
import type { StudentAtDoor } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import { Heading } from "./heading";
import { Said } from "./said";
import styles from "./styles.module.css";
import { PASSWORD_DIGITS, show, withError } from "./actions";
import { Pad } from "./pad";
import { Portrait } from "./portrait";
import type { Door, KidZone } from "./state";
import { TopBar } from "./top-bar";

const STR_HI = "Hi ";
const STR_TYPE = "! Type your password";
const STR_SPOKEN = "Type your password.";
const STR_NOT_ME = "That’s not me";

export interface PasswordScreenProps {
  /** All read once. */
  zone: KidZone;
  door: Door;
  student: StudentAtDoor;
}

export function PasswordScreen(props: PasswordScreenProps): JSX.Element {
  const { zone, door, student } = props;
  const place = Math.max(
    door.class.students.findIndex(({ id }) => id === student.id),
    0,
  );
  return (
    <main class={styles["zone"]}>
      <TopBar className={door.class.name} />
      <div class={styles["panel"]}>
        <Portrait place={place} student={student} />
        <Said words={() => withError(zone, STR_SPOKEN)}>
          <Heading>
            {STR_HI}
            <bdi>{student.name}</bdi>
            {STR_TYPE}
          </Heading>
        </Said>
        <Pad zone={zone} digits={PASSWORD_DIGITS} />
        <button class={styles["textButton"]} type="button" ref={onCapture("click", () => show(zone, { kind: "Name", door }))}>
          {STR_NOT_ME}
        </button>
      </div>
    </main>
  );
}
