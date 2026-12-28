// A box to pick or drop one file, which checks its type and size and shows its name or picture.
//
// Owns: components/src/file_input. Consumers: the resource and course editors, the profile image and circle dialogs,
// the audio input, the school end page. Cases: file-input.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal, Show } from "solid-js";
import { BYTES_IN_MB, limit } from "../../lib/limits";
import { onCapture } from "../../lib/listen";
import { FaButton } from "../fa-button/fa-button";
import { FaIcon } from "../fa-icon/fa-icon";
import { hostAttrs, type HostProps } from "../host";
import { InputFile } from "../input-file/input-file";
import styles from "./file-input.module.css";
import { validateAccepts } from "./validate-accepts";

export const STR_WRONG_FILE_TYPE = "Oh no! We don't accept this type of file.";
const STR_FILE_TOO_LARGE = (mb: number): string => `Oh no! This file is too heavy. Maximum file size: ${mb} MB.`;
export const STR_LABEL_PRIMARY = "Upload or drag file here";
const STR_HINT = "Stretches to fit.";
const STR_MAX = (mb: number): string => `Max ${mb} MB.`;

export interface FileInputProps {
  /** The file shown at first; later the box keeps its own. */
  value?: File | undefined;
  /** A valid file, or undefined after an invalid one or the X. */
  onChange: (file: File | undefined) => void;
  /** MIME types with `*`, separated by commas; default "", everything. */
  accept?: string | undefined;
  /** Default true. */
  showBorder?: boolean | undefined;
  previewImages?: boolean | undefined;
  labelPrimary?: string | undefined;
  /** Shown before the size that a file can have. */
  hint?: string | undefined;
  errorMsgType?: string | undefined;
  /** data-testid of the <input>. */
  testId?: string | undefined;
  /** A named slot of the caller: host={{ "data-slot": "file" }}. */
  host?: HostProps | undefined;
}

export function FileInput(props: FileInputProps): JSX.Element {
  const host = hostAttrs("FileInput", styles["host"], () => props.host);
  const [value, setValue] = createSignal<{ readonly file: File | undefined }>(initialValue(props));
  const [isTooLarge, setIsTooLarge] = createSignal(false);
  const [isWrongType, setIsWrongType] = createSignal(false);

  const report = (file: File | undefined) => {
    setValue({ file });
    props.onChange(file);
  };
  // An invalid file removes the earlier one. Its error goes when the box is clicked to choose again.
  const onFile = (file: File) => {
    const tooLarge = file.size > limit("uploadBoxMb") * BYTES_IN_MB;
    const wrongType = !validateAccepts(props.accept ?? "", file.type);
    setIsTooLarge(tooLarge);
    setIsWrongType(wrongType);
    report(tooLarge || wrongType ? undefined : file);
  };
  const hasError = () => isTooLarge() || isWrongType();
  const clearErrors = () => {
    setIsTooLarge(false);
    setIsWrongType(false);
  };

  return (
    <span {...host}>
      <Show when={value().file}>
        <FaButton icon="fa-regular fa-xmark" host={{ class: styles["remove"], ref: onCapture("click", () => report(undefined)) }} />
      </Show>
      <InputFile
        accept={props.accept ?? ""}
        wrapperClass={styles["inputWrapper"]}
        onFile={onFile}
        testId={props.testId}
        host={{
          class: [styles["input"], { [styles["error"] ?? ""]: hasError() }],
          style: (props.showBorder ?? true) ? { border: `dashed 2px var(${hasError() ? "--red-alert" : "--light-blue-4"})` } : {},
          ref: onCapture("click", clearErrors),
        }}
      >
        <Show
          when={value().file}
          keyed
          fallback={
            <div class={styles["empty"]}>
              <FaIcon icon="fa-light fa-cloud-arrow-up" host={{ class: styles["icon"] }} />
              <p class={[styles["text"], styles["pickFileMessage"]]}>{props.labelPrimary ?? STR_LABEL_PRIMARY}</p>
              <Show when={!hasError()}>
                <p class={[styles["text"], styles["fileSize"]]}>{props.hint ?? STR_HINT} {STR_MAX(limit("uploadBoxMb"))}</p>
              </Show>
              <Show when={isTooLarge()}>
                <p class={[styles["text"], styles["errorMessage"]]}>{STR_FILE_TOO_LARGE(limit("uploadBoxMb"))}</p>
              </Show>
              <Show when={isWrongType()}>
                <p class={[styles["text"], styles["errorMessage"]]}>{props.errorMsgType ?? STR_WRONG_FILE_TYPE}</p>
              </Show>
            </div>
          }
        >
          {/* Legacy behavior: components/src/file_input/dom.rs:104-106 (PB-T070-ui-file-input-object-url): the preview's
              object URL is never revoked, so the page keeps every previewed file. */}
          {(file) =>
            props.previewImages === true && file.type.startsWith("image/") ? (
              <img
                class={styles["image"]}
                style={{ overflow: "hidden", width: "100%", height: "100%", "object-fit": "cover" }}
                src={URL.createObjectURL(file)}
              />
            ) : (
              <p class={styles["text"]}>{file.name}</p>
            )
          }
        </Show>
      </InputFile>
    </span>
  );
}

function initialValue(props: FileInputProps): { readonly file: File | undefined } {
  return { file: props.value };
}
