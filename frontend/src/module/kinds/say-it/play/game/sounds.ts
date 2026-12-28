// The sounds of Say It, one at a time: the teacher's recordings, and the student's own.
//
// The teacher's go through the mixer, as every sound of a module. The student's own is played here, so that their voice
// does not leave this page.
// Consumers: ./state.ts. Cases: ./state.test.ts.
import type { Audio } from "../../../../../contract/index";
import { audioMixer, audioPathLib } from "../../../../../lib/audio";
import { rethrowIfCrash } from "../../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../../lib/mutable";

/** Which one plays: its button shows a way to stop it. */
export type Sound = "instructions" | "teacher" | "me" | "feedback";

export interface Sounds {
  readonly playing: Mutable<Sound | null>;
  /** Stops the one before. `onEnded` does not run for one that is stopped. */
  play(sound: Sound, source: Audio | File, onEnded?: () => void): void;
  stop(): void;
}

export function createSounds(): Sounds {
  const playing = createMutable<Sound | null>(null);
  let stopCurrent: (() => void) | undefined;
  const stop = (): void => {
    const before = stopCurrent;
    stopCurrent = undefined;
    before?.();
    playing.setNeq(null);
  };
  return {
    playing,
    stop,
    play(sound, source, onEnded) {
      stop();
      const start = source instanceof File ? playFile(source) : playAudio(source);
      stopCurrent = start.stop;
      playing.set(sound);
      void start.ended.then(() => {
        // Another one may play by now.
        if (stopCurrent !== start.stop) return;
        stop();
        onEnded?.();
      });
    },
  };
}

interface Started {
  readonly stop: () => void;
  /** Also for one that can't be played; maybe never for one that was stopped. */
  readonly ended: Promise<unknown>;
}

function playAudio(audio: Audio): Started {
  const { handle, ended } = audioMixer.playUntilEnded(audioPathLib(audio));
  return { stop: () => handle.drop(), ended };
}

function playFile(file: File): Started {
  const url = URL.createObjectURL(file);
  const element = document.createElement("audio");
  element.src = url;
  const ended = new Promise<void>((resolve) => {
    element.addEventListener("ended", () => resolve());
    element.addEventListener("error", () => resolve());
    void (async () => {
      try {
        await element.play();
      } catch (error) {
        rethrowIfCrash(error);
        resolve();
      }
    })();
  });
  return {
    stop: () => {
      element.pause();
      URL.revokeObjectURL(url);
    },
    ended,
  };
}
