// A box for words: it keeps the text and is what the Hebrew keyboard types into
// (the inputs of frontend/apps/crates/entry/kids/src/kidzone/studio).
//
// Consumers: every view of pages/kids/studio with a box, except the instructions and the picture search.
// Cases: studio.test.tsx and the editors' tests.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../../lib/listen";
import type { Mutable } from "../../../lib/mutable";
import { typedText } from "../../../ui/kidzone/typed-text";
import { rememberTyping } from "./fields";

export interface TypedInputProps {
  /** Read once, as onChange. */
  text: Mutable<string>;
  onChange: (text: string) => void;
  maxLength: number;
  class?: string | undefined;
  /** Set on the boxes of a row, which a new row is entered by. */
  slot?: "box" | undefined;
  label?: string | undefined;
  placeholder?: string | undefined;
}

export function TypedInput(props: TypedInputProps): JSX.Element {
  const { text, onChange } = props;
  const type = (input: HTMLInputElement): void => {
    input.value = text.get();
    onCapture("input", () => {
      const typed = typedText(input);
      text.set(typed);
      onChange(typed);
    })(input);
    rememberTyping(input);
  };
  return (
    <input
      class={props.class}
      data-slot={props.slot}
      dir="auto"
      maxlength={props.maxLength}
      autocomplete="off"
      aria-label={props.label}
      placeholder={props.placeholder}
      ref={type}
    />
  );
}
