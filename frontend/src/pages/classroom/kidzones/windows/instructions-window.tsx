// What students read and hear before they play a given JIG
// (frontend/apps/crates/entry/classroom/src/kidzones/give.rs:504-585).
//
// Consumers: window-frame. Cases: windows.test.tsx.
import type { JSX } from "@solidjs/web";
import type { AudioId, ClassId, GivenJig } from "../../../../contract/index";
import { MAX_INSTRUCTIONS_CHARS } from "../../../../lib/classmate";
import { onCapture } from "../../../../lib/listen";
import { createMutable } from "../../../../lib/mutable";
import { routedEffect, routedOnCleanup } from "../../../../lib/routed";
import { AudioInput } from "../../../../module/systems/audio-input/audio-input";
import { createAudioInput } from "../../../../module/systems/audio-input/state";
import { HebrewButtons } from "../../../../ui/hebrew-buttons/hebrew-buttons";
import { typedText } from "../../../../ui/kidzone/typed-text";
import { saveInstructions } from "../give-actions";
import styles from "../kidzones.module.css";
import { CancelButton } from "../parts/cancel-button";
import { ErrorLine } from "../parts/error-line";
import type { KidZonesState } from "../state";

const STR_INTRO = "Students see these before they play ";
const STR_LABEL = "Instructions";
const STR_PLACEHOLDER = "Match each Hebrew word to its picture.";
const STR_SAY = "Say the instructions";
const STR_SAY_TOO = "Say them too, for students who can’t read yet";
const STR_CANCEL = "Cancel";
const STR_SAVE = "Save";

export interface InstructionsWindowProps {
  state: KidZonesState;
  classId: ClassId;
  given: GivenJig;
}

export function InstructionsWindow(props: InstructionsWindowProps): JSX.Element {
  const { state, classId, given } = props;
  const saved = given.instructionsAudio;
  let text = given.instructions;
  let audio: AudioId | null = saved;
  let area: HTMLTextAreaElement | undefined;
  const problem = createMutable<string | undefined>(undefined);
  const recording = createAudioInput({
    extAudio: () => (saved === null ? null : { id: saved, lib: "User" }),
    onAdd: (added) => {
      audio = added.id;
    },
    onDelete: () => {
      audio = null;
    },
    // A toast would be behind the window.
    onNoMicrophone: problem.set,
  });
  const isRecording = (): boolean => ["Recording", "Uploading"].includes(recording.mode.signal().kind);
  routedEffect(
    () => isRecording(),
    (is) => {
      if (is) problem.set(undefined);
    },
  );
  // Lets go of the microphone.
  routedOnCleanup(() => recording.recorder.close());
  return (
    <div>
      <p>
        {STR_INTRO}
        <bdi>{given.title}</bdi>.
      </p>
      <HebrewButtons kind="reveal" field={() => area} />
      <label class={styles["field"]}>
        {STR_LABEL}
        <textarea
          dir="auto"
          rows={4}
          maxlength={MAX_INSTRUCTIONS_CHARS}
          placeholder={STR_PLACEHOLDER}
          ref={[
            (element: HTMLTextAreaElement) => {
              area = element;
              element.value = given.instructions;
            },
            onCapture("input", () => {
              text = typedText(area);
            }),
          ]}
        />
      </label>
      <div class={styles["say"]} role="group" aria-label={STR_SAY}>
        <p>{STR_SAY_TOO}</p>
        <AudioInput state={recording} host={{ class: styles["audioInput"] }} />
        <ErrorLine error={problem} />
      </div>
      <div class={styles["actions"]}>
        <CancelButton state={state} label={STR_CANCEL} />
        <button
          class={styles["button"]}
          type="button"
          disabled={state.busy.signal() || isRecording()}
          ref={onCapture("click", () => saveInstructions(state, classId, given, text, audio))}
        >
          {STR_SAVE}
        </button>
      </div>
    </div>
  );
}
