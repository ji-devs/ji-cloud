// A box to pick or drop one file, which checks its type and size and shows its name or picture.
//
// Owns: components/src/file_input. Consumers: the resource and course editors, the profile image and circle dialogs,
// the audio input, the school end page. Cases: file-input.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal, Show } from "solid-js";
import { onCapture } from "../../lib/listen";
import { FaButton } from "../fa-button/fa-button";
import { FaIcon } from "../fa-icon/fa-icon";
import { hostAttrs, type HostProps } from "../host";
import { InputFile } from "../input-file/input-file";
import styles from "./file-input.module.css";
import { validateAccepts } from "./validate-accepts";

/** MaxSize::MB5, the only and default size. */
export const MAX_SIZE_MB5 = 5 * 1024 * 1024;
const STR_MAX_SIZE = "5 MB";

export const STR_WRONG_FILE_TYPE = "Oh no! We don't accept this type of file.";
export const STR_FILE_TOO_LARGE = "Oh no! This file is too heavy. Maximum file size: ";
export const STR_LABEL_PRIMARY = "Upload or drag file here";
export const STR_LABEL_SECONDARY = "Stretches to fit. Max ";

export interface FileInputProps {
  /** The file shown at first; later the box keeps its own. */
  value?: File | undefined;
  /** A valid file, or undefined after an invalid one or the X. */
  onChange: (file: File | undefined) => void;
  /** Bytes; default 5 MB. */
  maxSize?: number | undefined;
  /** MIME types with `*`, separated by commas; default "", everything. */
  accept?: string | undefined;
  /** Default true. */
  showBorder?: boolean | undefined;
  previewImages?: boolean | undefined;
  labelPrimary?: string | undefined;
  labelSecondary?: string | undefined;
  errorMsgType?: string | undefined;
  errorMsgSize?: string | undefined;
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
  // Legacy behavior: components/src/file_input/actions.rs:8-24 (PB-Q-_shared-chrome-48): an invalid file removes the
  // earlier one, and its error stays until another file is chosen.
  const onFile = (file: File) => {
    const tooLarge = file.size > (props.maxSize ?? MAX_SIZE_MB5);
    const wrongType = !validateAccepts(props.accept ?? "", file.type);
    setIsTooLarge(tooLarge);
    setIsWrongType(wrongType);
    report(tooLarge || wrongType ? undefined : file);
  };
  const hasError = () => isTooLarge() || isWrongType();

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
          // Legacy behavior: components/src/file_input/dom.rs:41-44 (PB-T070-ui-file-input-error-border): the inline
          // border hides the error colour of the class, so an error never turns the border red.
          style: (props.showBorder ?? true) ? { border: "dashed 2px var(--light-blue-4)" } : {},
        }}
      >
        <Show
          when={value().file}
          keyed
          fallback={
            <div class={styles["empty"]}>
              <FaIcon icon="fa-light fa-cloud-arrow-up" host={{ class: styles["icon"] }} />
              <Show when={!hasError()}>
                <p class={[styles["text"], styles["pickFileMessage"]]}>{props.labelPrimary ?? STR_LABEL_PRIMARY}</p>
                <p class={[styles["text"], styles["fileSize"]]}>{props.labelSecondary ?? `${STR_LABEL_SECONDARY}${STR_MAX_SIZE}`}</p>
              </Show>
              <Show when={isTooLarge()}>
                <p class={[styles["text"], styles["errorMessage"]]}>{props.errorMsgSize ?? `${STR_FILE_TOO_LARGE}${STR_MAX_SIZE}`}</p>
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
