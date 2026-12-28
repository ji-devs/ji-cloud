// The audio input: how to add an audio, what is there now, and the buttons to record, play, stop and delete.
//
// Owns: the frame of the widget (components/src/audio/input/dom.rs and its root element
// elements/src/module/_common/edit/widgets/audio-input/audio-input.ts) and the subscription to the caller's audio.
// Consumers: the instructions editor, the Audio tab of the cards editor, other editor sidebars.
// Cases: audio-input.test.tsx.
import type { JSX } from "@solidjs/web";
import { createUniqueId, Show, untrack } from "solid-js";
import { emitted, routedEffect, routedMemo } from "../../../lib/routed";
import { hostAttrs, type HostProps } from "../../../ui/host";
import { setAudioExt } from "./actions";
import styles from "./audio-input.module.css";
import { AddMethod } from "./components/add-method";
import { Delete } from "./components/delete";
import { MainAction } from "./components/main-action";
import { MainContent } from "./components/main-content";
import type { AudioInputMode, AudioInputState } from "./state";

export interface AudioInputProps {
  state: AudioInputState;
  /** A low box, for a sidebar with much more in it. */
  isCompact?: boolean | undefined;
  host?: HostProps | undefined;
}

const ELEMENT_MODES: Readonly<Record<AudioInputMode["kind"], "default" | "active" | "success" | "done">> = {
  Recording: "active",
  Uploading: "active",
  Empty: "default",
  Stopped: "success",
  Playing: "done",
};

export function AudioInput(props: AudioInputProps): JSX.Element {
  const state = untrack(() => props.state);
  // A page can have several, and the two choices of each go together.
  const group = createUniqueId();
  const { extAudio } = state.options;
  if (extAudio !== undefined) {
    // Boxed: the caller's audio is set again each time its source changes, also to an equal one.
    routedEffect(
      () => ({ audio: extAudio() ?? null }),
      ({ audio }) => setAudioExt(state, audio),
    );
  }
  // A new object for every change of either: the action and the content are built anew each time (dom.rs:25-43).
  const shown = routedMemo(() => ({ mode: state.mode.signal(), addMethod: state.addMethod.signal() }));
  const root = hostAttrs("AudioInput", styles["host"], () => props.host);
  return (
    <span {...root} data-mode={ELEMENT_MODES[state.mode.signal().kind]} data-compact={props.isCompact === true ? "true" : "false"}>
      <div class={styles["options"]}>
        <AddMethod state={state} group={group} addMethod="Record" />
        <AddMethod state={state} group={group} addMethod="Upload" />
      </div>
      <div class={styles["mainContent"]}>
        <Show when={emitted(shown)} keyed>
          {({ mode, addMethod }) => <MainContent state={state} mode={mode} addMethod={addMethod} />}
        </Show>
      </div>
      <div class={styles["actions"]}>
        <Delete state={state} />
        <Show when={emitted(shown)} keyed>
          {({ mode, addMethod }) => (
            <span data-slot="main-action">
              <MainAction state={state} mode={mode} addMethod={addMethod} />
            </span>
          )}
        </Show>
      </div>
    </span>
  );
}
