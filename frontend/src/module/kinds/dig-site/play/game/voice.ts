// Plays the teacher's recordings, one at a time, and says whether the student heard one to its end.
//
// The mixer plays them, as every sound of a module, but it can't say how long one is, and it says "ended" as well for one
// that did not load or start. A second audio element asks the browser for its length, without playing, and one that ended
// sooner than it can have played has failed.
// Consumers: ./state.ts. Cases: ../player.test.tsx.
import type { Audio } from "../../../../../contract/index";
import { audioMixer, audioPathLib, type AudioHandle } from "../../../../../lib/audio";
import { createMutable, type Mutable } from "../../../../../lib/mutable";

/** It did not play, or there is no sign of it yet: it may be slow, or play in a browser that does not say its length. */
export type VoiceTrouble = "failed" | "silent";
export type VoiceOutcome = "heard" | VoiceTrouble;

/** The part of its length that a recording which played took at least. The length of some files is a guess. */
const LEAST_PART = 0.5;
/** The same in seconds, when the browser does not say the length. */
const LEAST_SECONDS = 2;
/** Nobody waits longer than this for a recording of which there is no sign. */
const SILENT_MS = 15_000;

export interface Playing {
  /** null until it is known. */
  readonly seconds: number | null;
}

export interface Voice {
  /** What plays now. */
  readonly playing: Mutable<Playing | null>;
  /**
   * Stops the one before. `onDone` does not run for one that is stopped. It runs again for one that was "silent" at first,
   * once that has ended.
   */
  play(audio: Audio, onDone?: (outcome: VoiceOutcome) => void): void;
  stop(): void;
}

export function createVoice(): Voice {
  const playing = createMutable<Playing | null>(null);
  let current: { readonly handle: AudioHandle; readonly probe: HTMLAudioElement; readonly silent: ReturnType<typeof setTimeout> } | undefined;

  const stop = (): void => {
    const before = current;
    current = undefined;
    clearTimeout(before?.silent);
    before?.handle.drop();
    before?.probe.removeAttribute("src");
    playing.setNeq(null);
  };

  return {
    playing,
    stop,
    play(audio, onDone) {
      stop();
      const path = audioPathLib(audio);
      const probe = document.createElement("audio");
      const { handle, ended } = audioMixer.playUntilEnded(path);
      const since = Date.now();
      const silent = setTimeout(() => onDone?.("silent"), SILENT_MS);
      const mine = { handle, probe, silent };
      current = mine;
      playing.set({ seconds: null });
      const finish = (outcome: VoiceOutcome): void => {
        if (current !== mine) return;
        stop();
        onDone?.(outcome);
      };
      probe.preload = "metadata";
      probe.addEventListener("loadedmetadata", () => {
        if (current !== mine) return;
        clearTimeout(silent);
        if (Number.isFinite(probe.duration)) playing.set({ seconds: probe.duration });
      });
      probe.addEventListener("error", () => finish("failed"));
      probe.src = path.url;
      void ended.then((outcome) => {
        const least = Number.isFinite(probe.duration) ? probe.duration * LEAST_PART : LEAST_SECONDS;
        if (outcome === "ended") finish(probe.error === null && Date.now() - since >= least * 1000 ? "heard" : "failed");
      });
    },
  };
}
