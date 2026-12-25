// Plays a recording, and stops it when pressed again (frontend/apps/crates/entry/kids/src/kidzone/aloud.rs:113-140).
// Consumers: home-window, family-page, pages/kids/studio. Cases: aloud.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { Audio } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import { createMutable } from "../../../lib/mutable";
import { audioLibUrl } from "../../../lib/path";
import { stopSpeech } from "./aloud";
import { Icon } from "./icon";
import styles from "./styles.module.css";

const STR_LISTEN = "Listen";
const STR_STOP = "Stop";
const STR_FAILED = "It can’t play right now. Try again soon.";

export interface ListenButtonProps {
  /** Read once. */
  audio: Pick<Audio, "id" | "lib">;
}

export function ListenButton(props: ListenButtonProps): JSX.Element {
  const { audio } = props;
  const url = audioLibUrl(audio.lib, audio.id);
  const isPlaying = createMutable(false);
  const hasFailed = createMutable(false);
  const toggle = (): void => {
    stopSpeech();
    hasFailed.setNeq(false);
    isPlaying.set(!isPlaying.get());
  };
  const fail = (): void => {
    isPlaying.set(false);
    hasFailed.set(true);
  };
  return (
    <div>
      <button class={[styles["button"], styles["quiet"]]} type="button" ref={onCapture("click", toggle)}>
        <Icon name={isPlaying.signal() ? "fa-solid fa-stop" : "fa-solid fa-volume"} />
        {isPlaying.signal() ? STR_STOP : STR_LISTEN}
      </button>
      <p role="status">{hasFailed.signal() ? STR_FAILED : ""}</p>
      <Show when={isPlaying.signal()}>
        <audio autoplay src={url} ref={[onCapture("ended", () => isPlaying.set(false)), onCapture("error", fail)]} />
      </Show>
    </div>
  );
}
