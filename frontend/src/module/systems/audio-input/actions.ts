// What changes the audio of an audio input (components/src/audio/input/actions.rs).
//
// Owns: setting the audio from inside (with the caller's callbacks) and from outside (without), and the upload.
// Consumers: audio-input.tsx and its components.
// Cases: actions.test.ts.
import type { Audio } from "../../../contract/index";
import { uploadAudio } from "../../../lib/audio-upload";
import { panic } from "../../../lib/crash";
import { setModeNeq, type AudioInputState } from "./state";

/** The audio was changed here, by an upload, the delete button or the choice of the add method: tells the caller. */
export function setAudio(state: AudioInputState, audio: Audio | null): void {
  const previous = state.mode.get();
  setAudioExt(state, audio);
  if (audio !== null) state.options.onAdd?.(audio);
  // Without an audio there was nothing to delete.
  else if (previous.kind === "Playing" || previous.kind === "Stopped") state.options.onDelete?.();
}

/** The caller's audio changed: only shows it. */
export function setAudioExt(state: AudioInputState, audio: Audio | null): void {
  setModeNeq(state, audio === null ? { kind: "Empty" } : { kind: "Stopped", audio });
}

/** Uploads the file. It ends without an audio when the upload fails or is cancelled, and the caller is not told. */
export async function fileChange(state: AudioInputState, file: File): Promise<void> {
  state.mode.set({ kind: "Uploading" });
  // Legacy behavior: a running upload keeps its abort controller borrowed, so a second file crashes the page after the
  // mode changed; it sends no request, and the first upload goes on and is saved. The file input is back during an
  // upload when the caller's audio signal runs again, as when the instructions' text is typed
  // (frontend/apps/crates/components/src/audio/input/actions.rs:62-66, PB-T070-audio-upload-second).
  if (state.isAborterHeld) panic("RefCell already borrowed");
  state.aborter = new AbortController();
  // Not released when the code below throws: a task that panicked kept its borrow.
  state.isAborterHeld = true;
  const uploaded = await uploadAudio(file, state.aborter.signal);
  if (uploaded.ok) setAudio(state, { id: uploaded.value, lib: "User" });
  state.isAborterHeld = false;
  if (!uploaded.ok) state.mode.set({ kind: "Empty" });
}

export function cancelUpload(state: AudioInputState): void {
  state.aborter.abort();
}
