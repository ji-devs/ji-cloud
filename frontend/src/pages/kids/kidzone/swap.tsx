// What a screen shows in one place, made anew for every value: a dominator child_signal whose content can be read aloud.
//
// Owns: Swap, and SpeakerContext, by which a Speaker inside tells the places around it that it is there.
// Consumers: pages/kids. Cases: aloud.test.tsx.
//
// Legacy behavior: in a browser without window.speechSynthesis the place stays empty for good once content with a
// read-aloud button is taken away, with one uncaught TypeError: the button stops the voice as it goes, which throws
// before the next content is there (frontend/apps/crates/entry/kids/src/kidzone/aloud.rs:41-45, PB-Q-kids-kidzone-19).
import type { JSX } from "@solidjs/web";
import { createContext, Show, untrack, useContext } from "solid-js";
import { createMutable } from "../../../lib/mutable";
import { routedOnCleanup } from "../../../lib/routed";
import { isSpeechMissing, stopSpeech } from "./aloud";

export const SpeakerContext = createContext<() => void>(() => undefined);

export interface SwapProps<T extends object> {
  /** A new object is new content, also when it says the same. */
  value: T | null | undefined;
  /** Without a value. */
  fallback?: JSX.Element;
  children: (value: T) => JSX.Element;
}

export function Swap<T extends object>(props: SwapProps<T>): JSX.Element {
  const isStuck = createMutable(false);
  return (
    <Show when={!isStuck.signal()}>
      <Show when={props.value} keyed fallback={props.fallback}>
        {(value) => (
          <Content onStuck={() => isStuck.set(true)}>
            {untrack(() => props.children(value))}
          </Content>
        )}
      </Show>
    </Show>
  );
}

let isErrorDue = false;

function Content(props: { readonly onStuck: () => void; readonly children: JSX.Element }): JSX.Element {
  const tellOutside = useContext(SpeakerContext);
  let hasSpeaker = false;
  const noteSpeaker = (): void => {
    hasSpeaker = true;
    tellOutside();
  };
  routedOnCleanup(() => {
    if (!hasSpeaker || !isSpeechMissing()) return;
    props.onStuck();
    // Places inside each other go together, with the first button's error alone.
    if (isErrorDue) return;
    isErrorDue = true;
    queueMicrotask(() => {
      isErrorDue = false;
      stopSpeech();
    });
  });
  return <SpeakerContext value={noteSpeaker}>{props.children}</SpeakerContext>;
}
