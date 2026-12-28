// A drop zone that also opens the file chooser (elements/src/core/inputs/primitives/file.ts). Consumers: ui/file-input,
// which checks the type, and the page of the user's pictures.
import type { JSX } from "@solidjs/web";
import { createSignal, createUniqueId } from "solid-js";
import { hostAttrs, type HostProps } from "../host";
import styles from "./input-file.module.css";

export interface InputFileProps {
  accept?: string | undefined;
  /** The first chosen or dropped file. */
  onFile?: ((file: File) => void) | undefined;
  /** All of them. Only the first, without `multiple`. */
  onFiles?: ((files: readonly File[]) => void) | undefined;
  multiple?: boolean | undefined;
  /** Added to the <label> (the part "wrapper"). */
  wrapperClass?: string | undefined;
  /** data-testid of the <input>. */
  testId?: string | undefined;
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function InputFile(props: InputFileProps): JSX.Element {
  const root = hostAttrs("InputFile", styles["host"], () => props.host);
  // The label names its own input, not the first control a caller puts in it.
  const id = createUniqueId();
  const report = (list: FileList | null | undefined): void => {
    const files = props.multiple === true ? [...(list ?? [])] : [...(list ?? [])].slice(0, 1);
    const [first] = files;
    if (first === undefined) return;
    props.onFile?.(first);
    props.onFiles?.(files);
  };
  const onChange = (event: { readonly currentTarget: HTMLInputElement }): void => {
    const input = event.currentTarget;
    report(input.files);
    // Choosing the same file again fires another change.
    input.value = "";
  };
  const [isDragged, setIsDragged] = createSignal(false);
  const onDragLeave = (event: DragEvent & { readonly currentTarget: HTMLElement }): void => {
    // Not when it only comes over something in the box.
    if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setIsDragged(false);
  };
  const onDrop = (event: DragEvent): void => {
    event.preventDefault();
    setIsDragged(false);
    report(event.dataTransfer?.files);
  };
  return (
    <span {...root} data-dragged={isDragged()}>
      <label for={id} class={[styles["wrapper"], props.wrapperClass]} onDrop={onDrop} onDragEnter={() => setIsDragged(true)} onDragLeave={onDragLeave} onDragOver={(event) => event.preventDefault()}>
        {props.children}
        <input data-shadow id={id} class={styles["input"]} type="file" form="" onChange={onChange} accept={props.accept ?? ""} multiple={props.multiple ?? false} data-testid={props.testId} />
      </label>
    </span>
  );
}
