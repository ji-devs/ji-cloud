// A KidZone was just made: its code and QR code, and the way to the cards
// (frontend/apps/crates/entry/classroom/src/kidzones/dialogs.rs:212-259).
//
// Consumers: window-frame. Cases: windows.test.tsx.
import type { JSX } from "@solidjs/web";
import type { Class } from "../../../../contract/index";
import { onCapture } from "../../../../lib/listen";
import { classCodeText, classUrl, qrSvg } from "../../../../ui/kidzone/cards";
import { goToClass } from "../actions";
import styles from "../kidzones.module.css";
import { AGE_LABELS } from "../names";
import { CardsButton } from "../parts/cards-button";
import { ClassCodeButton } from "../parts/class-code-button";
import type { KidZonesState } from "../state";

const STR_NAME = "Name of KidZone";
const STR_STUDENTS = "Number of students";
const STR_AGES = "Ages";
const STR_CODE = "Class code";
const STR_QR = "Class QR code";
const STR_QR_LABEL = "QR code that opens this class’s sign-in page";
const STR_DONE = "Done";

export function LiveWindow(props: { state: KidZonesState; classroom: Class }): JSX.Element {
  const { state, classroom } = props;
  return (
    <div>
      <dl>
        <Row term={STR_NAME} value={classroom.name} />
        <Row term={STR_STUDENTS} value={String(classroom.students.length)} />
        <Row term={STR_AGES} value={AGE_LABELS[classroom.ageRange]} />
      </dl>
      <div class={styles["codes"]}>
        <div>
          <p>{STR_CODE}</p>
          <ClassCodeButton state={state} classroom={classroom} />
        </div>
        <div>
          <p>{STR_QR}</p>
          <div class={styles["qr"]} role="img" aria-label={STR_QR_LABEL} innerHTML={qrSvg(classUrl(classCodeText(classroom.code)))} />
        </div>
      </div>
      <div class={styles["actions"]}>
        <CardsButton state={state} classroom={classroom} />
        <button class={styles["button"]} type="button" ref={onCapture("click", () => goToClass(state, classroom.id))}>
          {STR_DONE}
        </button>
      </div>
    </div>
  );
}

function Row(props: { term: string; value: string }): JSX.Element {
  return (
    <div>
      <dt>{props.term}</dt>
      <dd dir="auto">{props.value}</dd>
    </div>
  );
}
