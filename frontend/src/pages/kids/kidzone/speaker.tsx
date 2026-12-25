// The button that reads a screen aloud (frontend/apps/crates/entry/kids/src/kidzone/aloud.rs:85-111). It must be inside
// a Swap.
// Consumers: said, home-window. Cases: aloud.test.tsx.
import type { JSX } from "@solidjs/web";
import { useContext } from "solid-js";
import { onCapture } from "../../../lib/listen";
import { createMutable } from "../../../lib/mutable";
import { routedOnCleanup } from "../../../lib/routed";
import { canSpeak, isSpeechMissing, speak, stopSpeech } from "./aloud";
import { Icon } from "./icon";
import styles from "./styles.module.css";
import { SpeakerContext } from "./swap";

const STR_READ_ALOUD = "Read this aloud";

/** Browsers take a moment to find their voices (aloud.rs:97). */
const LOOKS_MS = [0, 100, 400, 1500, 3000];

export interface SpeakerProps {
  /** Looked up when the button is pressed, for what changes on the screen. */
  words: () => string;
}

export function Speaker(props: SpeakerProps): JSX.Element {
  // There for a moment, before anything is painted: a window that opens gives this button the focus, and it keeps it
  // when it is there again at once (aloud.rs:84, whose style_signal is first looked at after showModal).
  const isShown = createMutable(true);
  let isGone = false;
  const lookForVoices = async (): Promise<void> => {
    await Promise.resolve();
    isShown.set(false);
    for (const wait of LOOKS_MS) {
      await new Promise((resolve) => setTimeout(resolve, wait));
      if (isGone) return;
      if (canSpeak(props.words())) {
        isShown.set(true);
        return;
      }
    }
  };
  // Not a crash when it throws: the TypeError stays an uncaught error (aloud.ts).
  void lookForVoices();
  useContext(SpeakerContext)();
  routedOnCleanup(() => {
    isGone = true;
    if (!isSpeechMissing()) stopSpeech();
  });
  return (
    <button
      class={styles["speaker"]}
      type="button"
      aria-label={STR_READ_ALOUD}
      style={{ display: isShown.signal() ? undefined : "none" }}
      ref={onCapture("click", () => speak(props.words()))}
    >
      <Icon name="fa-solid fa-volume" />
    </button>
  );
}
