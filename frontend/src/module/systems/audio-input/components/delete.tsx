// The delete button of the audio input, there while it has an audio (components/src/audio/input/components/delete.rs and
// elements/src/module/_common/edit/widgets/audio-input/audio-input-delete.ts).
// Consumer: audio-input.tsx. Cases: audio-input.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { ButtonRect } from "../../../../ui/button-rect/button-rect";
import { hostAttrs } from "../../../../ui/host";
import { ImgUi } from "../../../../ui/img-ui/img-ui";
import { setAudio } from "../actions";
import type { AudioInputState } from "../state";
import styles from "./delete.module.css";

const STR_DELETE = "Delete";

export function Delete(props: { state: AudioInputState }): JSX.Element {
  const state = untrack(() => props.state);
  const hasAudio = (): boolean => "audio" in state.mode.signal();
  const root = hostAttrs("AudioInputDelete", styles["host"], () => undefined);
  return (
    <span {...root} data-slot="delete" data-testid="audioInput.delete" style={{ display: hasAudio() ? undefined : "none" }} ref={onCapture("click", () => setAudio(state, null))}>
      <ButtonRect kind="text" color="blue" host={{ class: styles["button"] }}>
        <div class={styles["content"]}>
          <ImgUi path="module/_common/edit/widgets/sidebar/audio-input/delete.svg" />
          {STR_DELETE}
        </div>
      </ButtonRect>
    </span>
  );
}
