// A text that turns into an input of its own width on a double click (elements/src/core/inputs/primitives/text-content.ts).
// Enter or a mousedown elsewhere reports the text, Escape takes it back. Consumer: the admin categories page. Cases:
// input-text-content.test.tsx.
//
// Legacy behavior: every Enter and every mousedown elsewhere reports the text, also an unchanged one, and that mousedown
// logs "dispatching?"; setSelectionRange(0, -1) selects all (text-content.ts:80-90,121-127, PB-Q-_shared-chrome-66).
import type { JSX } from "@solidjs/web";
import { addWindowListener } from "../../lib/listen";
import { routedEffect, routedMemo, routedOnCleanup, routedOnSettled } from "../../lib/routed";
import { elementProperty } from "../element-property";
import { hostAttrs, type HostProps } from "../host";
import styles from "./input-text-content.module.css";

export interface InputTextContentProps {
  value?: string | undefined;
  /** Opens the field each time the caller sets it to true; it closes by itself. */
  editing?: boolean | undefined;
  /** The click that opens the field. */
  clickMode?: "single" | "double" | undefined;
  onInput?: ((detail: { value: string }) => void) | undefined;
  /** Enter, or a mousedown outside while the field is open. Also with an unchanged text. */
  onChange?: ((detail: { value: string }) => void) | undefined;
  /** Escape. */
  onReset?: (() => void) | undefined;
  host?: HostProps | undefined;
}

export function InputTextContent(props: InputTextContentProps): JSX.Element {
  const root = hostAttrs("InputTextContent", undefined, () => props.host);
  const editing = elementProperty(() => props.editing ?? false);
  const value = routedMemo(() => props.value ?? "");
  let host: HTMLElement | undefined;
  let input: HTMLInputElement | undefined;
  let measure: HTMLElement | undefined;
  let stopListening: (() => void) | undefined;

  const resizeInput = (): void => {
    if (input === undefined || measure === undefined) return;
    measure.textContent = input.value;
    input.style.width = `${measure.getBoundingClientRect().width}px`;
  };
  const report = (): void => {
    if (input === undefined) return;
    const text = input.value;
    props.onChange?.({ value: text });
    editing.setNeq(false);
  };
  const onGlobalMouseDown = (event: MouseEvent): void => {
    if (host !== undefined && event.composedPath().includes(host)) return;
    console.log("dispatching?");
    report();
  };
  const removeGlobalListener = (): void => {
    stopListening?.();
    stopListening = undefined;
  };
  const handleEditing = (): void => {
    removeGlobalListener();
    if (!editing.get()) return;
    stopListening = addWindowListener("mousedown", onGlobalMouseDown, {});
    if (input === undefined) return;
    input.focus();
    input.value = props.value ?? "";
    input.setSelectionRange(0, -1);
    resizeInput();
  };

  const attach = (element: HTMLInputElement): void => {
    input = element;
    element.value = props.value ?? "";
  };
  routedEffect(() => value(), (text) => { if (input !== undefined) input.value = text; }, { defer: true });
  const isEditing = routedMemo(() => editing.signal());
  routedEffect(() => isEditing(), () => handleEditing(), { defer: true });
  routedOnSettled(() => {
    resizeInput();
    handleEditing();
  });
  routedOnCleanup(removeGlobalListener);

  const onKey = (event: KeyboardEvent): void => {
    const key = event.key.toLowerCase();
    if (key === "escape") {
      if (input !== undefined) input.value = props.value ?? "";
      editing.setNeq(false);
      props.onReset?.();
    } else if (key === "enter") {
      report();
    }
  };
  const onInput = (event: { readonly currentTarget: HTMLInputElement }): void => {
    props.onInput?.({ value: event.currentTarget.value });
    resizeInput();
  };
  const visibleWhen = (visible: boolean): Record<string, boolean> => ({ [styles["visible"] ?? ""]: visible });
  return (
    <span {...root} ref={(element) => { host = element; }}>
      {/* The white space at the edges of the old template (elements/src/core/inputs/primitives/text-content.ts:211-234). */}
      {" "}
      <input data-shadow ref={attach} class={[styles["input"], visibleWhen(editing.signal())]} type="text" form="" onInput={onInput} onKeyUp={onKey} />
      {" "}
      <span
        class={[styles["text"], visibleWhen(!editing.signal())]}
        onDblClick={() => { if ((props.clickMode ?? "double") === "double") editing.setNeq(true); }}
        onClick={() => { if (props.clickMode === "single") editing.setNeq(true); }}
      >
        {props.value ?? ""}
      </span>
      {" "}
      <span ref={(element) => { measure = element; }} class={styles["measure"]} />
      {" "}
    </span>
  );
}
