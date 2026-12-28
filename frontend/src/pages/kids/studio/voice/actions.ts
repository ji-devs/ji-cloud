// Recording a voice (frontend/apps/crates/entry/kids/src/kidzone/studio/voice.rs:96-147).
//
// Consumer: voice-box.tsx. Cases: voice.test.tsx.
import { rethrowIfCrash } from "../../../../lib/crash";
import { askLimit } from "../../../../lib/limits";
import { createAudioRecorder, type AudioRecorder } from "../../../../module/systems/audio-input/recorder";
import { stopSpeech } from "../../kidzone/aloud";
import { uploadRecording } from "../../kidzone/api";
import { spawn } from "../../kidzone/spawn";
import type { Audio } from "../../../../contract/index";
import { change, type Studio } from "../state";
import type { Voice } from "./state";

const STR_NO_MICROPHONE = "Jigzi can’t hear you. Let it use the microphone, or ask your teacher for help.";
const STR_NOT_SAVED = "Your recording wasn’t saved. Check the internet and record it again.";
const STR_NOT_PLAYED = "Your recording can’t play right now. Try again soon.";

function recorderOf(studio: Studio): AudioRecorder {
  studio.recorder ??= createAudioRecorder();
  return studio.recorder;
}

const second = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 1000));

/** Plays the recording. One at a time: another one stops. */
export function play(voice: Voice, studio: Studio): void {
  stopPlaying(studio);
  studio.playing = voice;
  voice.doing.set("Playing");
}

export function stopPlaying(studio: Studio): void {
  const { playing } = studio;
  studio.playing = null;
  if (playing?.doing.get() === "Playing") playing.doing.set("Nothing");
}

export function startRecording(voice: Voice, studio: Studio): void {
  if (studio.recording.replace(true)) return;
  studio.error.set(null);
  // Or it would be in the recording
  stopSpeech();
  stopPlaying(studio);
  voice.doing.set("Starting");
  spawn(async () => {
    if (!(await didStart(studio))) {
      voice.doing.set("Nothing");
      studio.recording.set(false);
      studio.error.set(STR_NO_MICROPHONE);
      return;
    }
    const { stopped } = voice;
    voice.seconds.set(0);
    voice.doing.set("Recording");
    const most = await askLimit("studentRecordingSeconds");
    while (voice.seconds.get() < most) {
      await second();
      if (voice.stopped !== stopped || studio.left) return;
      voice.seconds.set(voice.seconds.get() + 1);
    }
    stopRecording(voice, studio);
  });
}

async function didStart(studio: Studio): Promise<boolean> {
  try {
    await recorderOf(studio).start();
    return true;
  } catch (error) {
    rethrowIfCrash(error);
    return false;
  }
}

export function stopRecording(voice: Voice, studio: Studio): void {
  if (voice.doing.replace("Saving") !== "Recording") return;
  voice.stopped += 1;
  spawn(async () => {
    const audio = await saveRecording(studio);
    if (audio === undefined) {
      studio.error.set(STR_NOT_SAVED);
    } else {
      voice.audio.set(audio);
      change(studio);
    }
    voice.doing.set("Nothing");
    studio.recording.set(false);
  });
}

async function saveRecording(studio: Studio): Promise<Audio | undefined> {
  let file: File;
  try {
    file = await recorderOf(studio).stop();
  } catch (error) {
    rethrowIfCrash(error);
    return undefined;
  }
  const saved = await uploadRecording(file);
  return saved.ok ? saved.value : undefined;
}

export function deleteRecording(voice: Voice, studio: Studio): void {
  voice.audio.set(null);
  change(studio);
}

export function failPlaying(studio: Studio): void {
  stopPlaying(studio);
  studio.error.set(STR_NOT_PLAYED);
}
