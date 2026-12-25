// A labelled text or text area that writes to the asset with each letter
// (frontend/apps/crates/entry/admin/src/jig_curation/details/dom/mod.rs:131-206).
// Consumers: the JIG, playlist and resource details. Cases: curation.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture } from "../../../lib/listen";
import type { Mutable } from "../../../lib/mutable";
import { InputWrapper } from "../../../ui/input-wrapper/input-wrapper";
import styles from "./text-field.module.css";

export interface TextFieldProps {
  label: string;
  value: Mutable<string>;
  /** Read once. */
  multiline?: boolean | undefined;
}

export function TextField(props: TextFieldProps): JSX.Element {
  const listen = (element: HTMLInputElement | HTMLTextAreaElement): void => onCapture("input", () => props.value.set(element.value))(element);
  return (
    <InputWrapper label={props.label} host={{ class: props.multiline === true ? styles["multiline"] : undefined }}>
      <Show when={props.multiline === true} fallback={<input ref={listen} value={props.value.signal()} />}>
        <textarea ref={listen} value={props.value.signal()} />
      </Show>
    </InputWrapper>
  );
}
