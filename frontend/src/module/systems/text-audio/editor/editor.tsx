// The editor of an activity's instructions or feedback: a text, of at most 250 characters unless its owner says so, and an audio
// (components/src/instructions/editor/dom.rs).
//
// Owns: TextAudioEditor, the view of createTextAudioEditor (state.ts). Consumers: the Instructions and Feedback
// tabs of the module editors.
// Cases: editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { graphemeCount, limitText } from "../../../../lib/text";
import { HebrewButtons } from "../../../../ui/hebrew-buttons/hebrew-buttons";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import { InputWrapper } from "../../../../ui/input-wrapper/input-wrapper";
import { AudioInput } from "../../audio-input/audio-input";
import { createAudioInput } from "../../audio-input/state";
import styles from "./editor.module.css";
import type { TextAudioEditorState } from "./state";

/** dom.rs:15, in grapheme clusters. */
export const MAX_INSTRUCTION_TEXT_LEN = 250;

export interface TextAudioEditorProps {
  state: TextAudioEditorState;
  host?: HostProps | undefined;
}

export function TextAudioEditor(props: TextAudioEditorProps): JSX.Element {
  const state = untrack(() => props.state);
  const root = hostAttrs("TextAudioEditor", styles["host"], () => props.host);
  const audio = createAudioInput({
    extAudio: () => state.instructions.signal().audio,
    onAdd: (added) => save(state, { audio: added }, true),
    onDelete: () => save(state, { audio: null }, true),
  });
  return (
    <span {...root}>
      <InstructionsTextInput state={state} />
      <AudioInput state={audio} />
    </span>
  );
}

function save(state: TextAudioEditorState, change: { text: string | null } | { audio: InstructionsAudio }, alsoHistory: boolean): void {
  const instructions = { ...state.instructions.get(), ...change };
  state.instructions.set(instructions);
  state.callbacks.save({ ...instructions }, alsoHistory);
}

type InstructionsAudio = ReturnType<TextAudioEditorState["instructions"]["get"]>["audio"];

/** render_text. */
function InstructionsTextInput(props: { state: TextAudioEditorState }): JSX.Element {
  const state = untrack(() => props.state);
  const text = (): string => state.instructions.signal().text ?? "";
  const max = state.text.max ?? MAX_INSTRUCTION_TEXT_LEN;
  const changeText = (element: HTMLTextAreaElement, alsoHistory: boolean): void => {
    const limited = limitText(max, element.value);
    const isCut = limited !== element.value;
    save(state, { text: limited === "" ? null : limited }, alsoHistory);
    if (isCut) element.value = limited;
  };
  const listen = (element: HTMLTextAreaElement): void => {
    onCapture("input", () => changeText(element, false))(element);
    onCapture("change", () => changeText(element, true))(element);
  };
  // Legacy behavior: the text is the textarea's content, which is only its default value, so once the user has typed an
  // undo or redo changes the label's count and the saved text but not what the textarea shows
  // (frontend/apps/crates/components/src/instructions/editor/dom.rs:64, PB-Q-shared-board-130).
  return (
    <InputWrapper label={`${state.text.label} (${graphemeCount(text())}/${max})`} hebrewInputs={<HebrewButtons kind="reveal" host={{ "data-slot": "hebrew-inputs" }} />}>
      <textarea
        dir="auto"
        placeholder={state.text.placeholder}
        rows={4}
        data-testid="moduleEditor.instructionsText"
        ref={listen}
      >
        {text()}
      </textarea>
    </InputWrapper>
  );
}
