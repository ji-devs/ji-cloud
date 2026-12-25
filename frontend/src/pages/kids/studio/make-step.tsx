// Making the activity, and the JIG's name (frontend/apps/crates/entry/kids/src/kidzone/studio/dom.rs:129-199).
//
// Consumer: studio.tsx. Cases: studio.test.tsx.
import type { JSX } from "@solidjs/web";
import type { StudentJigState } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import { Heading } from "../kidzone/heading";
import { Said } from "../kidzone/said";
import styles from "../kidzone/styles.module.css";
import { displayName, usualTitle } from "./actions";
import { EditorView } from "./editor-view";
import { ErrorLine } from "./error-line";
import { change, isReady, type Studio } from "./state";
import { TypedInput } from "./typed-input";

const STR_NAME = "Name of my JIG";
const STR_NEXT = "Next";
const STR_WARNING: Readonly<Record<StudentJigState, string>> = {
  draft: "",
  submitted: "Your teacher can see this JIG. If you change it, show it to them again.",
  approved:
    "Your teacher approved this JIG. If you change it, your family’s link stops working until your teacher approves it again. Then you get a new link.",
};

/** MAX_STUDENT_JIG_TITLE_CHARS (shared/rust/src/domain/student.rs:161) */
const MAX_TITLE_CHARS = 60;

export function MakeStep(props: { studio: Studio }): JSX.Element {
  const { studio } = props;
  // The activity can't change while this step is shown.
  const kind = studio.kind.get();
  const name = kind === null ? "" : displayName(kind);
  const editor = studio.editor.get();
  const need = editor?.need(studio.young) ?? "";
  const warning = STR_WARNING[studio.openedAs];
  const title = `Make your ${name} JIG`;
  return (
    <section class={styles["sheet"]}>
      <Said words={() => `${warning} ${title}. ${need} Then tap Next.`}>
        <Heading>{title}</Heading>
      </Said>
      {studio.openedAs !== "draft" && <p class={styles["note"]}>{warning}</p>}
      <label class={styles["field"]}>
        {STR_NAME}
        <TypedInput text={studio.title} onChange={() => change(studio)} maxLength={MAX_TITLE_CHARS} placeholder={kind === null ? "" : usualTitle(studio, kind)} />
      </label>
      {editor !== null && <EditorView editor={editor} studio={studio} />}
      <ErrorLine studio={studio} />
      <div class={styles["actions"]}>
        {/* Leaving the step would leave a recording going */}
        <button class={styles["button"]} type="button" disabled={!isReady(studio) || studio.recording.signal()} ref={onCapture("click", () => studio.step.set("Say"))}>
          {STR_NEXT}
        </button>
        <p class={styles["tip"]}>{isReady(studio) ? "" : need}</p>
      </div>
    </section>
  );
}
