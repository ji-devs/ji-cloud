// What changes the audio of an audio input (components/src/audio/input/actions.rs).
//
// Owns: setting the audio from inside (with the caller's callbacks) and from outside (without), the end of a recording, and the upload.
// Consumers: audio-input.tsx and its components, the word puzzles editor.
// Cases: actions.test.ts.
import type { Audio } from "../../../contract/index";
import { uploadAudio } from "../../../lib/audio-upload";
import { rethrowIfCrash } from "../../../lib/crash";
import { error as toastError } from "../../../ui/toasts/toasts";
import { setModeNeq, type AudioInputState } from "./state";

const STR_NOT_RECORDED = "Something went wrong and your recording is gone. Please record it again.";

/** The audio was changed here, by an upload, the delete button or the choice of the add method: tells the caller. */
export function setAudio(state: AudioInputState, audio: Audio | null): void {
  const previous = state.mode.get();
  setAudioExt(state, audio);
  if (audio !== null) state.options.onAdd?.(audio);
  // Without an audio there was nothing to delete.
  else if (previous.kind === "Playing" || previous.kind === "Stopped") state.options.onDelete?.();
}

/** The caller's audio changed: only shows it. Still none during a recording or an upload is no news: something else of the caller's changed. */
export function setAudioExt(state: AudioInputState, audio: Audio | null): void {
  if (audio === null && ["Recording", "Uploading"].includes(state.mode.get().kind)) return;
  setModeNeq(state, audio === null ? { kind: "Empty" } : { kind: "Stopped", audio });
}

/**
 * Uploads the file, in place of one that is still uploading. It ends without an audio when the upload fails or is
 * cancelled, and the caller is not told.
 */
export async function fileChange(state: AudioInputState, file: File): Promise<void> {
  state.mode.set({ kind: "Uploading" });
  state.aborter.abort();
  const aborter = new AbortController();
  state.aborter = aborter;
  const uploaded = await uploadAudio(file, aborter.signal);
  if (state.aborter !== aborter) return;
  if (uploaded.ok) setAudio(state, { id: uploaded.value, lib: "User" });
  else state.mode.set({ kind: "Empty" });
}

/** Ends the recording and uploads it. */
export async function stopRecording(state: AudioInputState): Promise<void> {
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

/** The input goes away: lets go of the microphone. What is being recorded is kept, as if they had pressed Stop. */
export function leaveInput(state: AudioInputState): void {
  if (state.mode.get().kind === "Recording") void stopRecording(state);
  state.recorder.close();
}

export function cancelUpload(state: AudioInputState): void {
  state.aborter.abort();
}
