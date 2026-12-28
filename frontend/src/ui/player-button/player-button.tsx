// The button that plays an audio file and stops it again.
//
// Owns: components/src/audio/player_button. Consumers: the trace editor, the Drag & Drop editor.
// Cases: player-button.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal, Show } from "solid-js";
import type { Audio } from "../../contract/index";
import { audioMixer, audioPathLib, type AudioHandle } from "../../lib/audio/index";
import { onCapture } from "../../lib/listen";
import { routedOnCleanup } from "../../lib/routed";
import { ButtonIcon } from "../button-icon/button-icon";

export interface AudioPlayerButtonProps {
  audio: Audio;
}

export function AudioPlayerButton(props: AudioPlayerButtonProps): JSX.Element {
  let handle: AudioHandle | undefined;
  const [isPlaying, setIsPlaying] = createSignal(false);
  const stop = () => {
    handle?.drop();
    handle = undefined;
    setIsPlaying(false);
  };
  const play = () => {
    handle = audioMixer.playOnEnded(audioPathLib(props.audio), false, stop);
    setIsPlaying(true);
  };
  // Nothing else could stop the sound of a button that is gone.
  routedOnCleanup(() => handle?.drop());
  return (
    <span>
      <Show when={isPlaying()} fallback={<ButtonIcon icon="audio" host={{ ref: onCapture("click", play) }} />}>
        <ButtonIcon icon="audio-stop" host={{ ref: onCapture("click", stop) }} />
      </Show>
    </span>
  );
}
