// One of the two radio buttons that choose how an audio is added (components/src/audio/input/components/add_method.rs).
// Consumer: audio-input.tsx. Cases: audio-input.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { confirm } from "../../../../ui/confirm/confirm";
import { setAudio } from "../actions";
import type { AudioInputAddMethod, AudioInputState } from "../state";

const STR_OPTION_RECORD = "Record";
const STR_OPTION_UPLOAD = "Upload";
const STR_REPLACE_TITLE = "Are you sure?";
const STR_REPLACE_RECORDING = "Uploading a file replaces your recording.";
const STR_REPLACE_FILE = "Recording replaces the audio you have now.";
const STR_CONTINUE = "Continue";

export function AddMethod(props: { state: AudioInputState; addMethod: AudioInputAddMethod }): JSX.Element {
  const { state, addMethod } = untrack(() => ({ state: props.state, addMethod: props.addMethod }));
  const choose = (): void => {
    state.addMethod.set(addMethod);
    setAudio(state, null);
  };
  // There is an audio, which the other method replaces: the choice stays as it is until the teacher agrees.
  const askFirst = async (event: Event): Promise<void> => {
    if (!(event.target instanceof HTMLInputElement) || !("audio" in state.mode.get()) || state.addMethod.get() === addMethod) return;
    event.preventDefault();
    const message = addMethod === "Upload" ? STR_REPLACE_RECORDING : STR_REPLACE_FILE;
    if (await confirm({ title: STR_REPLACE_TITLE, message, confirmText: STR_CONTINUE })) choose();
  };
  return (
    <label data-slot="options" ref={[onCapture("click", (event) => void askFirst(event), { passive: false }), onCapture("change", choose)]}>
      <input type="radio" name="type" value={addMethod === "Record" ? "record" : "upload"} checked={state.addMethod.signal() === addMethod} data-testid="audioInput.method" data-method={addMethod === "Record" ? "record" : "upload"} />
      {addMethod === "Record" ? STR_OPTION_RECORD : STR_OPTION_UPLOAD}
    </label>
  );
}
