// The one action the audio input offers now (components/src/audio/input/components/main_action.rs).
// Consumer: audio-input.tsx, which builds a new one for every mode. Cases: audio-input.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { rethrowIfCrash } from "../../../../lib/crash";
import { onCapture } from "../../../../lib/listen";
import { ButtonRect } from "../../../../ui/button-rect/button-rect";
import { error as toastError } from "../../../../ui/toasts/toasts";
import { cancelUpload, fileChange } from "../actions";
import { setModeNeq, type AudioInputAddMethod, type AudioInputMode, type AudioInputState } from "../state";
import { AudioInputAction, type AudioInputActionKind } from "./audio-input-action";

const STR_CANCEL = "Cancel";
const STR_NO_MICROPHONE = "Couldn't use the microphone. Check that your browser allows it for this site.";

const STR_NOT_RECORDED = "Something went wrong and your recording is gone. Please record it again.";

export interface MainActionProps {
  state: AudioInputState;
  mode: AudioInputMode;
  addMethod: AudioInputAddMethod;
}

async function record(state: AudioInputState): Promise<void> {
  try {
    await state.recorder.start();
  } catch (error) {
    rethrowIfCrash(error);
    state.onNoMicrophone(STR_NO_MICROPHONE);
    return;
  }
  setModeNeq(state, { kind: "Recording" });
}

/** Ends the recording and uploads it. */
async function stopRecording(state: AudioInputState): Promise<void> {
  let file: File;
  try {
    file = await state.recorder.stop();
  } catch (error) {
    rethrowIfCrash(error);
    toastError(STR_NOT_RECORDED);
    setModeNeq(state, { kind: "Empty" });
    return;
  }
  await fileChange(state, file);
}

/** Opens the file chooser of the box above the button. */
function chooseFile({ target }: Event): void {
  if (target instanceof Element) target.closest('[data-component="AudioInput"]')?.querySelector<HTMLInputElement>('input[type="file"]')?.click();
}

export function MainAction(props: MainActionProps): JSX.Element {
  const { state, mode, addMethod } = untrack(() => ({ state: props.state, mode: props.mode, addMethod: props.addMethod }));
  const action = (kind: AudioInputActionKind, onClick: (event: Event) => void): JSX.Element => <AudioInputAction kind={kind} host={{ ref: onCapture("click", onClick) }} />;
  switch (mode.kind) {
    case "Uploading":
      return (
        <ButtonRect kind="text" color="blue" host={{ ref: onCapture("click", () => cancelUpload(state)) }}>
          {STR_CANCEL}
        </ButtonRect>
      );
    case "Empty":
      if (addMethod === "Record") {
        return action("record", () => void record(state));
      }
      return action("add-sound", chooseFile);
    case "Recording":
      return action("stop", () => void stopRecording(state));
    case "Stopped":
      return action("play", () => state.mode.set({ kind: "Playing", audio: mode.audio }));
    case "Playing":
      return action("stop", () => setModeNeq(state, { kind: "Stopped", audio: mode.audio }));
  }
}
