// A text of the teacher's, in any language, with its label and the Hebrew helpers.
//
// Consumers: ./period-step.tsx, ./artifact-step.tsx. Cases: ../../editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { graphemeCount, limitText } from "../../../../../../lib/text";
import { DIR_AUTO } from "../../../../../../ui/direction";
import { HebrewButtons } from "../../../../../../ui/hebrew-buttons/hebrew-buttons";
import { InputWrapper } from "../../../../../../ui/input-wrapper/input-wrapper";
import styles from "./steps.module.css";

export interface TextFieldProps {
  readonly label: string;
  readonly value: string;
  readonly placeholder?: string;
  /** The most characters. Read once. */
  readonly max: number;
  /** Lines of text that it shows; one line without it. Read once. */
  readonly rows?: number;
  readonly testId: string;
  /** `isSmall`: while the teacher types. */
  readonly onText: (text: string, isSmall: boolean) => void;
}

/** The part of the most characters from which on the label counts them. */
const COUNTS_FROM = 0.75;

export function TextField(props: TextFieldProps): JSX.Element {
  const { max, rows } = untrack(() => ({ max: props.max, rows: props.rows }));
  const take = (field: HTMLInputElement | HTMLTextAreaElement, isSmall: boolean): void => {
    const text = limitText(max, field.value);
    if (text !== field.value) field.value = text;
    props.onText(text, isSmall);
  };
  const label = (): string => {
    const count = graphemeCount(props.value);
    return count < max * COUNTS_FROM ? props.label : `${props.label} (${count}/${max})`;
  };
  return (
    <InputWrapper label={label()} hebrewInputs={<HebrewButtons kind="reveal" host={{ "data-slot": "hebrew-inputs" }} />}>
      <Show
        when={rows}
        fallback={
          <input
            type="text"
            dir={DIR_AUTO}
            value={props.value}
            placeholder={props.placeholder}
            data-testid={props.testId}
            onInput={(event) => take(event.currentTarget, true)}
            onChange={(event) => take(event.currentTarget, false)}
          />
        }
      >
        {(lines) => (
          <textarea
            class={styles["textarea"]}
            dir={DIR_AUTO}
            rows={lines()}
            value={props.value}
            placeholder={props.placeholder}
            data-testid={props.testId}
            onInput={(event) => take(event.currentTarget, true)}
            onChange={(event) => take(event.currentTarget, false)}
          />
        )}
      </Show>
    </InputWrapper>
  );
}
