// Telling people what to do, then trying, saving or showing the JIG
// (frontend/apps/crates/entry/kids/src/kidzone/studio/dom.rs:201-239,349-362).
//
// Consumer: studio.tsx. Cases: studio.test.tsx.
import type { JSX } from "@solidjs/web";
import type { ModuleKind } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import { typedText } from "../../../ui/kidzone/typed-text";
import { Heading } from "../kidzone/heading";
import { Said } from "../kidzone/said";
import styles from "../kidzone/styles.module.css";
import { ActionButton } from "./action-button";
import { saveAndLeave, showTeacher, tryIt } from "./actions";
import { ErrorLine } from "./error-line";
import { rememberTyping } from "./fields";
import { change, type Studio } from "./state";
import { StudioKeys } from "./studio-keys";
import { VoiceBox } from "./voice/voice-box";

const STR_TITLE = "Tell people what to do";
const STR_SPOKEN = "Tap Record, and tell people what to do. Then tap Show my teacher.";
const STR_RECORDING_OF = "what to do";
const STR_WHAT_TO_DO = "What to do";
const STR_SHOW_TEACHER = "Show my teacher";
const STR_TRY_IT = "Try it";
const STR_SAVE_FOR_LATER = "Save for later";

/** An example of what to tell people */
const STR_EXAMPLE: Readonly<Partial<Record<ModuleKind, string>>> = {
  Flashcards: "Read the card. Then turn it.",
  CardQuiz: "Pick the right answer.",
  Poster: "Look at my poster and listen.",
  TappingBoard: "Tap the picture and listen.",
  FindAnswer: "Tap the right place in the picture.",
  DragDrop: "Put everything in the right place.",
  WordPuzzles: "Find all the words.",
  Tracing: "Trace the letters.",
};
const STR_EXAMPLE_PAIRS = "Find the two cards that go together.";

function exampleFor(kind: ModuleKind | null): string {
  return kind === null ? "" : (STR_EXAMPLE[kind] ?? STR_EXAMPLE_PAIRS);
}

export function SayStep(props: { studio: Studio }): JSX.Element {
  const { studio } = props;
  // Young students can't type
  const canWrite = !studio.young || studio.instructions.get() !== "";
  return (
    <section class={styles["sheet"]}>
      <Said words={() => STR_SPOKEN}>
        <Heading>{STR_TITLE}</Heading>
      </Said>
      <VoiceBox voice={studio.said} studio={studio} what={STR_RECORDING_OF} />
      {canWrite && <InstructionsField studio={studio} />}
      <ErrorLine studio={studio} />
      <div class={styles["actions"]}>
        <ActionButton studio={studio} label={STR_SHOW_TEACHER} main onClick={() => showTeacher(studio)} />
        <ActionButton studio={studio} label={STR_TRY_IT} onClick={() => tryIt(studio)} />
        <ActionButton studio={studio} label={STR_SAVE_FOR_LATER} onClick={() => saveAndLeave(studio)} />
      </div>
    </section>
  );
}

function InstructionsField(props: { studio: Studio }): JSX.Element {
  const { studio } = props;
  const type = (area: HTMLTextAreaElement): void => {
    area.value = studio.instructions.get();
    onCapture("input", () => {
      studio.instructions.set(typedText(area));
      change(studio);
    })(area);
    rememberTyping(area);
  };
  return (
    <>
      <label class={styles["field"]}>
        {STR_WHAT_TO_DO}
        <textarea dir="auto" rows="3" maxlength="400" placeholder={exampleFor(studio.kind.get())} ref={type} />
      </label>
      <StudioKeys />
    </>
  );
}
