// Playing one sound of a settings list at a time
// (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/jig/settings/dom/{background,feedback}.rs, the play-pause
// click handlers). Consumer: jig-audio-lines.tsx. Cases: settings.test.ts.
import { audioMixer, type AudioHandle, type AudioPath } from "../../../../../../../lib/audio/index";
import { createMutable, type Mutable } from "../../../../../../../lib/mutable";

export interface AudioPreview {
  /** The line that plays. */
  readonly index: Mutable<number | null>;
  toggle(index: number, path: AudioPath): void;
  /** The list goes away. */
  stop(): void;
}

export function createAudioPreview(mixer: Pick<typeof audioMixer, "playOnEnded"> = audioMixer): AudioPreview {
  const index = createMutable<number | null>(null);
  let handle: AudioHandle | undefined;
  const setHandle = (next: AudioHandle | undefined): void => {
    const previous = handle;
    handle = next;
    previous?.drop();
  };
  const stop = (): void => {
    index.set(null);
    setHandle(undefined);
  };
  return {
    index,
    stop,
    toggle: (line, path) => {
      if (index.get() === line) {
        stop();
        return;
      }
      // The new sound starts before the one playing is let go.
      const next = mixer.playOnEnded(path, false, stop);
      index.set(line);
      setHandle(next);
    },
  };
}
