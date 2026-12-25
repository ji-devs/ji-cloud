// The audio input of the editors' sidebars: an audio file that is recorded, uploaded, played or deleted
// (components/src/audio/input/{state,options,callbacks}.rs).
//
// Owns: createAudioInput. Consumers: the instructions editor, the Audio tab of the cards editor, every other editor
// sidebar with an audio; the view is audio-input.tsx.
// Cases: audio-input.test.tsx.
import type { Audio } from "../../../contract/index";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { error as toastError } from "../../../ui/toasts/toasts";
import { createAudioRecorder, type AudioRecorder } from "./recorder";

export type AudioInputMode =
  | { readonly kind: "Playing"; readonly audio: Audio }
  | { readonly kind: "Stopped"; readonly audio: Audio }
  | { readonly kind: "Empty" }
  | { readonly kind: "Recording" }
  | { readonly kind: "Uploading" };

export type AudioInputAddMethod = "Record" | "Upload";

export interface AudioInputOptions {
  /**
   * The audio as the caller has it now (reactive). It sets the mode at first and each time it runs again: the initial
   * audio, and undo and redo.
   */
  readonly extAudio?: (() => Audio | null | undefined) | undefined;
  readonly onAdd?: ((audio: Audio) => void) | undefined;
  readonly onDelete?: (() => void) | undefined;
  /** Shows why the microphone cannot be used. Default: a toast, unless something covers those. */
  readonly onNoMicrophone?: ((message: string) => void) | undefined;
}

export interface AudioInputState {
  readonly options: AudioInputOptions;
  readonly onNoMicrophone: (message: string) => void;
  readonly mode: Mutable<AudioInputMode>;
  readonly addMethod: Mutable<AudioInputAddMethod>;
  readonly recorder: AudioRecorder;
  /** Aborts the last upload. */
  aborter: AbortController;
  /** An upload runs and holds `aborter`: another one cannot start (actions.ts, fileChange). */
  isAborterHeld: boolean;
}

/**
 * What the teacher chose last. Some editors make a new input when an audio is removed, and choosing the other method
 * removes it: the new one must start with that choice.
 */
let lastChosen: AudioInputAddMethod = "Record";

export function chooseMethod(state: AudioInputState, addMethod: AudioInputAddMethod): void {
  lastChosen = addMethod;
  state.addMethod.set(addMethod);
}

/** AudioInput::new. */
export function createAudioInput(options: AudioInputOptions): AudioInputState {
  return {
    options,
    onNoMicrophone: options.onNoMicrophone ?? toastError,
    mode: createMutable<AudioInputMode>({ kind: "Empty" }),
    addMethod: createMutable<AudioInputAddMethod>(lastChosen),
    recorder: createAudioRecorder(),
    aborter: new AbortController(),
    isAborterHeld: false,
  };
}

function isSameMode(a: AudioInputMode, b: AudioInputMode): boolean {
  if (a.kind !== b.kind) return false;
  if (!("audio" in a) || !("audio" in b)) return true;
  return a.audio.id === b.audio.id && a.audio.lib === b.audio.lib;
}

/** Mutable::set_neq over AudioInputMode's PartialEq. */
export function setModeNeq(state: AudioInputState, mode: AudioInputMode): void {
  if (!isSameMode(state.mode.get(), mode)) state.mode.set(mode);
}
