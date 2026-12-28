// Recording a voice: record, stop, listen, record again, delete
// (frontend/apps/crates/entry/kids/src/kidzone/studio/voice.rs:149-263).
//
// Consumers: say-step.tsx, the cards, the places and the poster. Cases: voice.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { limit } from "../../../../lib/limits";
import { onCapture } from "../../../../lib/listen";
import { audioLibUrl } from "../../../../lib/path";
import { emitted, routedMemo, routedOnCleanup } from "../../../../lib/routed";
import { Icon } from "../../kidzone/icon";
import styles from "../../kidzone/styles.module.css";
import { isBusy, type Studio } from "../state";
import { deleteRecording, failPlaying, play, startRecording, stopPlaying, stopRecording } from "./actions";
import { isRecorded, type Doing, type Voice } from "./state";

const STR_STOP = "Stop";
const STR_LISTEN = "Listen";
const STR_RECORD = "Record";
const STR_RECORD_AGAIN = "Record again";
const STR_DELETE = "Delete recording";
const STR_SAVING = "Saving…";
const STR_STARTING = "Getting the microphone…";

export interface VoiceBoxProps {
  /** Read once, as the studio. */
  voice: Voice;
  studio: Studio;
  /** What it belongs to, such as "place 2", for screen readers. */
  what: string;
}

export function VoiceBox(props: VoiceBoxProps): JSX.Element {
  const { voice, studio } = props;
  // Boxed: the buttons are made anew for every change.
  const shown = routedMemo(() => ({ recorded: isRecorded(voice), doing: voice.doing.signal() }));
  return (
    <div class={styles["voice"]} role="group" aria-label={`Recording for ${props.what}`}>
      <Show when={emitted(shown)} keyed>
        {({ doing, recorded }) => <div class={styles["choices"]}>{buttons(voice, studio, doing, recorded)}</div>}
      </Show>
    </div>
  );
}

function buttons(voice: Voice, studio: Studio, doing: Doing, recorded: boolean): JSX.Element {
  switch (doing) {
    case "Starting":
    case "Saving":
      return (
        <p class={styles["tip"]} role="status">
          {doing === "Saving" ? STR_SAVING : STR_STARTING}
        </p>
      );
    case "Recording":
      return (
        <>
          <Choice class={styles["stop"]} icon="fa-solid fa-stop" label={STR_STOP} onClick={() => stopRecording(voice, studio)} />
          <p class={styles["tip"]}>{`Recording… ${voice.seconds.signal()} of ${limit("studentRecordingSeconds")} seconds`}</p>
        </>
      );
    case "Playing":
      return (
        <>
          <Choice icon="fa-solid fa-stop" label={STR_STOP} onClick={() => stopPlaying(studio)} />
          <Player voice={voice} studio={studio} />
        </>
      );
    case "Nothing":
      return recorded ? <RecordedButtons voice={voice} studio={studio} /> : <RecordButton label={STR_RECORD} voice={voice} studio={studio} />;
  }
}

function RecordedButtons(props: { voice: Voice; studio: Studio }): JSX.Element {
  const { voice, studio } = props;
  return (
    <>
      <Choice icon="fa-solid fa-play" label={STR_LISTEN} disabled={studio.recording.signal()} onClick={() => play(voice, studio)} />
      <RecordButton label={STR_RECORD_AGAIN} voice={voice} studio={studio} />
      {/* Young students can't write instead, so most of theirs are needed */}
      {(!studio.young || voice.optional) && (
        <button class={styles["textButton"]} type="button" ref={onCapture("click", () => deleteRecording(voice, studio))}>
          {STR_DELETE}
        </button>
      )}
    </>
  );
}

/** Only one recording at a time */
function RecordButton(props: { label: string; voice: Voice; studio: Studio }): JSX.Element {
  return (
    <button class={styles["choice"]} type="button" disabled={isBusy(props.studio)} ref={onCapture("click", () => startRecording(props.voice, props.studio))}>
      <Icon name="fa-solid fa-microphone" />
      {props.label}
    </button>
  );
}

function Choice(props: { class?: string | undefined; icon: string; label: string; disabled?: boolean; onClick: () => void }): JSX.Element {
  return (
    <button class={[styles["choice"], props.class]} type="button" disabled={props.disabled ?? false} ref={onCapture("click", () => props.onClick())}>
      <Icon name={props.icon} />
      {props.label}
    </button>
  );
}

function Player(props: { voice: Voice; studio: Studio }): JSX.Element {
  const { voice, studio } = props;
  const audio = voice.audio.get();
  // Its row went away or was made anew: it would start again.
  routedOnCleanup(() => {
    if (studio.playing === voice) stopPlaying(studio);
  });
  return (
    <audio
      autoplay
      src={audio === null ? undefined : audioLibUrl(audio.lib, audio.id)}
      ref={[onCapture("ended", () => stopPlaying(studio)), onCapture("error", () => failPlaying(studio))]}
    />
  );
}
