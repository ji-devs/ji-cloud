// The class name with its Hebrew buttons (frontend/apps/crates/entry/classroom/src/kidzones/dialogs.rs:488-529).
// Consumers: the create and Manage windows. Cases: ../windows/windows.test.tsx.
import type { JSX } from "@solidjs/web";
import { MAX_CLASS_NAME_CHARS } from "../../../../lib/classmate";
import { onCapture } from "../../../../lib/listen";
import { HebrewButtons } from "../../../../ui/hebrew-buttons/hebrew-buttons";
import { typedText } from "../../../../ui/kidzone/typed-text";
import styles from "../kidzones.module.css";

const STR_LABEL = "Name of KidZone";
const STR_PLACEHOLDER = "Type your KidZone name here";

export interface NameFieldProps {
  /** Read once. */
  name: string;
  onInputName?: ((name: string) => void) | undefined;
  /** On Enter, and when the teacher leaves the field and its keyboard: each key of that keyboard sends a change event. */
  onSaveName?: ((name: string) => void) | undefined;
}

export function NameField(props: NameFieldProps): JSX.Element {
  let input: HTMLInputElement | undefined;
  let { name } = props;
  const save = (): void => props.onSaveName?.(name);
  const leave = ({ currentTarget, relatedTarget }: FocusEvent): void => {
    const isInside = currentTarget instanceof Node && relatedTarget instanceof Node && currentTarget.contains(relatedTarget);
    if (!isInside) save();
  };
  return (
    <div ref={onCapture("focusout", leave)}>
      <HebrewButtons kind="reveal" field={() => input} />
      <label class={styles["field"]}>
        {STR_LABEL}
        <input
          id="class-name"
          dir="auto"
          autocomplete="off"
          maxlength={MAX_CLASS_NAME_CHARS}
          placeholder={STR_PLACEHOLDER}
          ref={[
            (element: HTMLInputElement) => {
              input = element;
              element.value = name;
            },
            onCapture("input", () => {
              name = typedText(input);
              props.onInputName?.(name);
            }),
            onCapture("keydown", ({ key }) => {
              if (key === "Enter") save();
            }),
          ]}
        />
      </label>
    </div>
  );
}
