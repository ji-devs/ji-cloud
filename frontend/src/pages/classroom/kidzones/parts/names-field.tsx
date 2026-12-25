// The students' names, one on each line, with how many there are
// (frontend/apps/crates/entry/classroom/src/kidzones/dialogs.rs:531-558).
// Consumers: the create and Manage windows. Cases: ../windows/windows.test.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../../../lib/listen";
import type { Mutable } from "../../../../lib/mutable";
import { HebrewButtons } from "../../../../ui/hebrew-buttons/hebrew-buttons";
import { typedText } from "../../../../ui/kidzone/typed-text";
import styles from "../kidzones.module.css";
import { parseNames } from "../names";

const STR_PLACEHOLDER = "One name on each line";

export interface NamesFieldProps {
  label: string;
  names: Mutable<string>;
  /** The names already in the class. Read once. */
  existing: readonly string[];
}

export function NamesField(props: NamesFieldProps): JSX.Element {
  const { names, existing } = props;
  let area: HTMLTextAreaElement | undefined;
  return (
    <div>
      <HebrewButtons kind="reveal" field={() => area} />
      <label class={styles["field"]}>
        {props.label}
        <textarea
          id="student-names"
          dir="auto"
          rows={5}
          placeholder={STR_PLACEHOLDER}
          value={names.signal()}
          ref={[
            (element: HTMLTextAreaElement) => {
              area = element;
            },
            onCapture("input", () => names.setNeq(typedText(area))),
          ]}
        />
      </label>
      <p class={styles["note"]} role="status">
        {parseNames(names.signal(), existing).note ?? ""}
      </p>
    </div>
  );
}
