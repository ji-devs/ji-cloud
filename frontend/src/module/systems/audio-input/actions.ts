// What changes the audio of an audio input (components/src/audio/input/actions.rs).
//
// Owns: setting the audio from inside (with the caller's callbacks) and from outside (without), and the upload.
// Consumers: audio-input.tsx and its components.
// Cases: actions.test.ts.
import type { Audio } from "../../../contract/index";
import { uploadAudio } from "../../../lib/audio-upload";
import { setModeNeq, type AudioInputState } from "./state";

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

export function cancelUpload(state: AudioInputState): void {
  state.aborter.abort();
}
