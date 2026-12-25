// One of the two radio buttons that choose how an audio is added (components/src/audio/input/components/add_method.rs).
// Consumer: audio-input.tsx. Cases: audio-input.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { setAudio } from "../actions";
import type { AudioInputAddMethod, AudioInputState } from "../state";

const STR_OPTION_RECORD = "Record";
const STR_OPTION_UPLOAD = "Upload a file";

export function AddMethod(props: { state: AudioInputState; addMethod: AudioInputAddMethod }): JSX.Element {
  const { state, addMethod } = untrack(() => ({ state: props.state, addMethod: props.addMethod }));
  // Legacy behavior: choosing the other method deletes the audio that is there
  // (frontend/apps/crates/components/src/audio/input/components/add_method.rs:31-36, PB-Q-shared-board-109).
  const onChange = (): void => {
    state.addMethod.set(addMethod);
    setAudio(state, null);
  };
  return (
    <label data-slot="options" ref={onCapture("change", onChange)}>
      <input type="radio" name="type" value={addMethod === "Record" ? "record" : "upload"} checked={state.addMethod.signal() === addMethod} data-testid="audioInput.method" data-method={addMethod === "Record" ? "record" : "upload"} />
      {addMethod === "Record" ? STR_OPTION_RECORD : STR_OPTION_UPLOAD}
    </label>
  );
}
