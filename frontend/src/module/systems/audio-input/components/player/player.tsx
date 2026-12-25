// Plays the audio of the audio input and shows how far it is (components/src/audio/input/components/player/dom.rs).
// Consumer: main-content.tsx. Cases: audio-input.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal, untrack } from "solid-js";
import type { Audio } from "../../../../../contract/index";
import { onCapture } from "../../../../../lib/listen";
import { audioLibUrl } from "../../../../../lib/path";
import { ProgressBar } from "../../../../../ui/progress-bar/progress-bar";
import type { AudioInputState } from "../../state";
import { timeToPercent } from "./actions";

export function Player(props: { state: AudioInputState; audio: Audio }): JSX.Element {
  const { state, audio } = untrack(() => ({ state: props.state, audio: props.audio }));
  const [progress, setProgress] = createSignal(0);
  const listen = (element: HTMLAudioElement): void => {
    onCapture("timeupdate", () => setProgress(timeToPercent(element.duration, element.currentTime)))(element);
    onCapture("ended", () => state.mode.set({ kind: "Stopped", audio }))(element);
  };
  // The audio was a child the progress bar had no slot for: on the page, so it stops when it is removed, and never
  // shown. Beside the bar it is the same, an audio without controls has no box.
  return (
    <>
      <ProgressBar color="green" progress={progress()} host={{ "data-slot": "main-content" }} />
      <audio
        autoplay={true}
        src={audioLibUrl(audio.lib, audio.id)}
        ref={listen}
      />
    </>
  );
}
