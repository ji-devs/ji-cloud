// What the audio input shows now: a picture, the file input, the recording animation, the upload or the playback
// (components/src/audio/input/components/main_content.rs, and the element audio-input-recording of
// elements/src/module/_common/edit/widgets/audio-input/audio-input-recording.ts).
// Consumer: audio-input.tsx, which builds a new one for every mode. Cases: audio-input.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal, untrack } from "solid-js";
import { routedOnSettled } from "../../../../lib/routed";
import { FileInput } from "../../../../ui/file-input/file-input";
import { hostAttrs } from "../../../../ui/host";
import { ProgressBar } from "../../../../ui/progress-bar/progress-bar";
import { fileChange } from "../actions";
import type { AudioInputAddMethod, AudioInputMode, AudioInputState } from "../state";
import { AudioInputIcon } from "./audio-input-icon";
import styles from "./main-content.module.css";
import { Player } from "./player/player";
import { createUploadProgress, UPLOAD_PROGRESS_INTERVAL_MS } from "./upload-progress";

const STR_UPLOADING_TEXT = "Uploading... please wait.";

const slot = { "data-slot": "main-content" } as const;

export interface MainContentProps {
  state: AudioInputState;
  mode: AudioInputMode;
  addMethod: AudioInputAddMethod;
}

export function MainContent(props: MainContentProps): JSX.Element {
  const { state, mode, addMethod } = untrack(() => ({ state: props.state, mode: props.mode, addMethod: props.addMethod }));
  switch (mode.kind) {
    case "Playing":
      return <Player state={state} audio={mode.audio} />;
    case "Stopped":
      return <AudioInputIcon kind="success" host={slot} />;
    case "Recording":
      return <Recording />;
    case "Uploading":
      return <Uploading />;
    case "Empty":
      if (addMethod === "Record") return <AudioInputIcon kind="record" host={slot} />;
      return (
        <FileInput
          accept="audio/*"
          showBorder={false}
          previewImages={true}
          onChange={(file) => {
            if (file !== undefined) void fileChange(state, file);
          }}
          testId="audioInput.file"
          host={slot}
        />
      );
  }
}

function Recording(): JSX.Element {
  const root = hostAttrs("AudioInputRecording", undefined, () => slot);
  return (
    <span {...root}>
      <div class={styles["circle"]}>
        <span class={[styles["line"], styles["line1"]]} />
        <span class={[styles["line"], styles["line2"]]} />
        <span class={[styles["line"], styles["line3"]]} />
      </div>
    </span>
  );
}

function Uploading(): JSX.Element {
  const next = createUploadProgress();
  // The first step is taken at once: the stream's signal emits before its first tick.
  const [progress, setProgress] = createSignal(next());
  routedOnSettled(() => {
    const timer = setInterval(() => setProgress(next()), UPLOAD_PROGRESS_INTERVAL_MS);
    return () => clearInterval(timer);
  });
  return <ProgressBar color="blue" progress={progress()} progressLabel={<div data-slot="progress-label">{STR_UPLOADING_TEXT}</div>} host={slot} />;
}
